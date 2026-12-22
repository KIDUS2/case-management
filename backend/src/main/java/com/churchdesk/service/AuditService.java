package com.churchdesk.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import java.util.Locale;
import java.util.Objects;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.beans.factory.annotation.Value;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import com.churchdesk.dto.response.AuditDto;
import com.churchdesk.dto.common.PageDto;
import com.churchdesk.model.AuditLog;
import com.churchdesk.repository.AuditLogRepository;

/** Writes the "who did what" record. A problem here is logged but never stops the real work. */
@Service
public class AuditService {
    private static final Logger log = LoggerFactory.getLogger(AuditService.class);
    private final AuditLogRepository repo;
    private final byte[] key;
    private final org.springframework.transaction.PlatformTransactionManager txm;
    @PersistenceContext private EntityManager em;

    public record Check(boolean intact, long checked, Long badId, String problem) {}

    /** The seal key: AUDIT_KEY if set, otherwise the login secret. Someone who only has the database cannot forge seals without it. */
    public AuditService(AuditLogRepository repo, org.springframework.transaction.PlatformTransactionManager txm, @Value("${app.audit.key:}") String auditKey, @Value("${app.jwt.secret}") String jwtSecret) {
        this.repo = repo; this.txm = txm;
        this.key = ("audit:" + (auditKey == null || auditKey.isBlank() ? jwtSecret : auditKey)).getBytes(StandardCharsets.UTF_8);
    }

    private void lock() { em.createNativeQuery("select 1 from (select pg_advisory_xact_lock(884201)) x").getSingleResult(); }

    String seal(String prev, AuditLog a) {
        String text = String.join("\u001f", prev == null ? "" : prev, String.valueOf(a.getId()), a.getAt().getEpochSecond() + "." + a.getAt().getNano(),
                nz(a.getUsername()), nz(a.getAction()), nz(a.getEntity()), nz(a.getEntityId()), nz(a.getDetail()), nz(a.getIp()));
        try {
            Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return java.util.HexFormat.of().formatHex(mac.doFinal(text.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    private static String nz(String s) { return s == null ? "" : s; }

    /** Seals any lines written before sealing existed, oldest first. Safe to run again. */
    @Transactional
    public int sealOld() {
        lock();
        var rows = repo.findByHashIsNullOrderByIdAsc();
        if (rows.isEmpty()) return 0;
        String prev = repo.findTopByIdLessThanOrderByIdDesc(rows.get(0).getId()).map(AuditLog::getHash).orElse(null);
        for (AuditLog a : rows) { String h = seal(prev, a); a.seal(prev, h); prev = h; }
        return rows.size();
    }

    /** Walks the whole log: every line must carry the seal that its content and the line before it produce. */
    @Transactional(readOnly = true)
    public Check verify() {
        long checked = 0, last = 0; String prev = null;
        while (true) {
            var batch = repo.findByIdGreaterThanOrderByIdAsc(last, PageRequest.of(0, 1000));
            if (batch.isEmpty()) break;
            for (AuditLog a : batch) {
                last = a.getId(); checked++;
                if (a.getHash() == null) return new Check(false, checked, a.getId(), "This line has no seal");
                if (!Objects.equals(a.getPrevHash(), prev)) return new Check(false, checked, a.getId(), "A line before this one was removed or changed");
                if (!seal(a.getPrevHash(), a).equals(a.getHash())) return new Check(false, checked, a.getId(), "This line was changed after it was written");
                prev = a.getHash();
            }
        }
        return new Check(true, checked, null, null);
    }

    /** Saved in its own transaction so a failed login (which rolls back) is still recorded, and a problem here can never break the real work. */
    public void record(String username, String action, String entity, String entityId, String detail) {
        try {
            String d = detail == null ? null : detail.length() > 480 ? detail.substring(0, 480) : detail;
            String ipAddr = ip();
            var def = new org.springframework.transaction.support.DefaultTransactionDefinition(Propagation.REQUIRES_NEW.value());
            new org.springframework.transaction.support.TransactionTemplate(txm, def).executeWithoutResult(st -> {
                lock(); // one line at a time, so the chain never forks
                String prev = repo.findTopByOrderByIdDesc().map(AuditLog::getHash).orElse(null);
                AuditLog a = repo.saveAndFlush(new AuditLog(username, action, entity, entityId, d, ipAddr));
                a.seal(prev, seal(prev, a));
            });
        } catch (Exception e) {
            log.warn("Could not write audit record {}: {}", action, e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public PageDto<AuditDto> search(String q, int page, int size) {
        String like = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        // case codes are shown as ABC-123 but some lines keep ABC123: find them written either way
        String other = like.matches("[a-z0-9]{3}-[a-z0-9]{3}") ? like.replace("-", "")
                : like.matches("[a-z0-9]{6}") ? like.substring(0, 3) + "-" + like.substring(3) : like;
        var r = repo.search(like, other, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return new PageDto<>(r.getContent().stream().map(a -> new AuditDto(a.getId(), a.getAt(), a.getUsername(), a.getAction(), a.getEntity(), a.getEntityId(), a.getDetail(), a.getIp())).toList(),
                r.getTotalElements(), r.getNumber(), r.getSize());
    }

    static String ip() {
        try {
            var attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs == null) return null;
            var req = attrs.getRequest();
            String fwd = req.getHeader("X-Forwarded-For");
            return fwd != null && !fwd.isBlank() ? fwd.split(",")[0].trim() : req.getRemoteAddr();
        } catch (Exception e) { return null; }
    }
}
