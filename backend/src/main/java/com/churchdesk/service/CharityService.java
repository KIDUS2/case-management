package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.churchdesk.dto.request.CharityDecisionIn;
import com.churchdesk.dto.request.CharityRequestIn;
import com.churchdesk.dto.response.CharityDto;
import com.churchdesk.enums.Role;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CharityRequest;
import com.churchdesk.model.Church;
import com.churchdesk.repository.CharityRequestRepository;
import com.churchdesk.repository.ChurchRepository;

/** Churches ask the diocese for help (charity). Staff record the request, the leadership approves or declines it, the office marks it given. */
@Service
public class CharityService {

    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final CharityRequestRepository requests;
    private final ChurchRepository churches;
    private final OptionService options;
    private final AuditService audit;
    private final SecureRandom random = new SecureRandom();

    public CharityService(CharityRequestRepository requests, ChurchRepository churches, OptionService options, AuditService audit) {
        this.requests = requests; this.churches = churches; this.options = options; this.audit = audit;
    }

    /** Newest first. A sub-city office sees only the churches of its own sub-city. */
    @Transactional(readOnly = true)
    public List<CharityDto> list(AppUser me) {
        Map<Long, Church> byId = churches.findAll().stream().collect(Collectors.toMap(Church::getId, Function.identity()));
        return requests.findAll().stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .filter(r -> canSee(me, byId.get(r.getChurchId())))
                .map(r -> dto(r, byId.get(r.getChurchId()))).toList();
    }

    @Transactional
    public CharityDto create(CharityRequestIn in, AppUser me) {
        Church church = churches.findById(in.churchId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose the church."));
        if (!canSee(me, church)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only record requests for churches of your own sub-city.");
        CharityRequest r = new CharityRequest();
        r.setChurchId(church.getId());
        r.setRequestType(options.requireRequestType(in.requestType()));
        r.setDetails(in.details().trim());
        r.setAmount(in.amount());
        r.setRequestedBy(me.getUsername());
        r.setCode(newCode());
        r = requests.save(r);
        audit.record(me.getUsername(), "CHARITY_REQUESTED", "CHARITY", r.getCode(), church.getName() + " · " + r.getRequestType());
        return dto(r, church);
    }

    @Transactional
    public CharityDto decide(Long id, CharityDecisionIn in, AppUser me) {
        CharityRequest r = find(id);
        if (!CharityRequest.NEW.equals(r.getStatus())) throw new ResponseStatusException(HttpStatus.CONFLICT, "This request was already decided.");
        boolean approve = Boolean.TRUE.equals(in.approve());
        String note = in.note() == null || in.note().isBlank() ? null : in.note().trim();
        if (!approve && note == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write the reason for declining.");
        r.setStatus(approve ? CharityRequest.APPROVED : CharityRequest.DECLINED);
        r.setDecisionNote(note);
        r.setDecidedBy(me.getUsername());
        r.setDecidedAt(Instant.now());
        audit.record(me.getUsername(), approve ? "CHARITY_APPROVED" : "CHARITY_DECLINED", "CHARITY", r.getCode(), note);
        return dto(r, churches.findById(r.getChurchId()).orElse(null));
    }

    /** The help was given. */
    @Transactional
    public CharityDto done(Long id, AppUser me) {
        CharityRequest r = find(id);
        if (!CharityRequest.APPROVED.equals(r.getStatus())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Only an approved request can be marked as given.");
        r.setStatus(CharityRequest.DONE);
        r.setDoneBy(me.getUsername());
        r.setDoneAt(Instant.now());
        audit.record(me.getUsername(), "CHARITY_GIVEN", "CHARITY", r.getCode(), null);
        return dto(r, churches.findById(r.getChurchId()).orElse(null));
    }

    private CharityRequest find(Long id) { return requests.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found")); }

    private static boolean canSee(AppUser me, Church c) {
        if (me.getRole() != Role.SUBCITY) return true;
        return c != null && me.getSubCity() != null && me.getSubCity().equals(c.getSubCity());
    }

    private CharityDto dto(CharityRequest r, Church c) {
        return new CharityDto(r.getId(), r.getCode(), r.getChurchId(), c == null ? "?" : c.getName(), c == null ? null : c.getSubCity(), r.getRequestType(), r.getDetails(),
                r.getAmount(), r.getStatus(), r.getDecisionNote(), r.getRequestedBy(), r.getCreatedAt(), r.getDecidedBy(), r.getDecidedAt(), r.getDoneAt());
    }

    private String newCode() {
        for (int n = 0; n < 20; n++) {
            StringBuilder sb = new StringBuilder("CR");
            for (int i = 0; i < 6; i++) sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
            if (!requests.existsByCode(sb.toString())) return sb.toString();
        }
        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not make a request number. Please try again.");
    }
}
