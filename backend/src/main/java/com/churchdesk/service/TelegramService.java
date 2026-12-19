package com.churchdesk.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.churchdesk.enums.CaseStatus;
import com.churchdesk.enums.PartyRole;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CaseParty;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.repository.ChurchCaseRepository;
import com.churchdesk.util.EthCal;

/**
 * Lets a person follow their case in Telegram. Staff give them a private link (or QR code) that belongs to one case.
 * When the person presses Start, the bot sends the case number, and later every change of the case's progress.
 * Only progress is sent, never names or notes. A message that cannot be sent never stops any work.
 * The bot token and the webhook secret come from the server settings and are never shown or logged.
 */
@Service
public class TelegramService {
    private static final Logger log = LoggerFactory.getLogger(TelegramService.class);
    private static final String ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

    private final JdbcTemplate jdbc;
    private final ChurchCaseRepository cases;
    private final AccessService access;
    private final SettingService settings;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final SecureRandom random = new SecureRandom();
    private final String token, username, secret, envPublicUrl;

    public TelegramService(JdbcTemplate jdbc, ChurchCaseRepository cases, AccessService access, SettingService settings,
                           @Value("${app.telegram.token:}") String token, @Value("${app.telegram.username:}") String username,
                           @Value("${app.telegram.webhook-secret:}") String secret, @Value("${app.public-url:}") String envPublicUrl) {
        this.jdbc = jdbc; this.cases = cases; this.access = access; this.settings = settings;
        this.token = token == null ? "" : token.trim();
        this.username = username == null ? "" : username.trim().replaceFirst("^@", "");
        this.secret = secret == null ? "" : secret.trim();
        this.envPublicUrl = envPublicUrl == null ? "" : envPublicUrl.trim();
    }

    public boolean enabled() { return !token.isEmpty() && !username.isEmpty(); }

    public boolean secretOk(String given) {
        if (secret.isEmpty() || given == null) return false;
        return MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8), given.getBytes(StandardCharsets.UTF_8));
    }

    // ---- for staff: the private link of one case ----

    public record Link(boolean enabled, String url, int linked) {}

    @Transactional
    public Link link(Long caseId, AppUser actor) {
        ChurchCase c = cases.findById(caseId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
        access.assertCanView(c, actor);
        if (!enabled()) return new Link(false, null, 0);
        String tok = tokenOf(caseId);
        if (tok == null) {
            jdbc.update("update church_case set telegram_token = ? where id = ? and telegram_token is null", newToken(), caseId);
            tok = tokenOf(caseId);
        }
        Integer n = jdbc.queryForObject("select count(*) from case_telegram where case_id = ?", Integer.class, caseId);
        return new Link(true, "https://t.me/" + username + "?start=" + tok, n == null ? 0 : n);
    }

    /** The private Telegram link of a case, for the person who has just proved they own it (null when Telegram is off). */
    @Transactional
    public String publicLink(Long caseId) {
        if (!enabled() || caseId == null) return null;
        String tok = tokenOf(caseId);
        if (tok == null) {
            jdbc.update("update church_case set telegram_token = ? where id = ? and telegram_token is null", newToken(), caseId);
            tok = tokenOf(caseId);
        }
        return tok == null ? null : "https://t.me/" + username + "?start=" + tok;
    }

    private String tokenOf(Long caseId) {
        List<String> r = jdbc.queryForList("select telegram_token from church_case where id = ?", String.class, caseId);
        return r.isEmpty() ? null : r.get(0);
    }

    private String newToken() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 20; i++) sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        return sb.toString();
    }

    // ---- for the administrator: is it set up, and connect it ----

    public record Status(boolean token, boolean username, boolean secret, boolean publicUrl, String bot, boolean connected, String problem) {}

    public Status status() {
        boolean connected = false;
        String problem = null;
        String base = publicBase();
        if (enabled() && !secret.isEmpty() && base != null) {
            try {
                JsonNode r = json.readTree(post("getWebhookInfo", "{}").body()).path("result");
                connected = (base + "/api/public/telegram/" + secret).equals(r.path("url").asText(""));
                String err = r.path("last_error_message").asText("");
                if (connected && !err.isEmpty()) problem = err;
            } catch (Exception e) {
                log.warn("Telegram status check failed: {}", e.getClass().getSimpleName());
            }
        }
        return new Status(!token.isEmpty(), !username.isEmpty(), !secret.isEmpty(), base != null, username.isEmpty() ? null : "@" + username, connected, problem);
    }

    /** Tells Telegram where to send what people write to the bot. Returns Telegram's answer in words. */
    public String connect() {
        if (!enabled() || secret.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Set TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME and TELEGRAM_WEBHOOK_SECRET on the server first.");
        String base = publicBase();
        if (base == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Set the public address of the app first (PUBLIC_URL, or in Settings).");
        try {
            String body = json.writeValueAsString(Map.of("url", base + "/api/public/telegram/" + secret,
                    "allowed_updates", List.of("message"), "drop_pending_updates", true));
            HttpResponse<String> res = post("setWebhook", body);
            JsonNode n = json.readTree(res.body());
            if (n.path("ok").asBoolean(false)) return "Telegram is connected.";
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Telegram said: " + n.path("description").asText("no reason given"));
        } catch (ResponseStatusException e) { throw e;
        } catch (Exception e) {
            log.warn("Telegram setWebhook failed: {}", e.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not reach Telegram. Try again in a moment.");
        }
    }

    private String publicBase() {
        String base = settings.get(AppointmentService.PUBLIC_URL, "").trim();
        if (base.isEmpty()) base = envPublicUrl;
        return base.isEmpty() ? null : base.replaceAll("/+$", "");
    }

    // ---- what people write to the bot ----

    @Transactional
    public void handle(String body) {
        try {
            JsonNode m = json.readTree(body).path("message");
            long chat = m.path("chat").path("id").asLong(0);
            String text = m.path("text").asText("").trim();
            if (chat == 0 || text.isEmpty()) return;
            if (text.startsWith("/start") && text.length() > 6 && text.substring(6).trim().length() > 0) {
                linkChat(chat, text.substring(6).trim());
            } else if (text.startsWith("/stop")) {
                int n = jdbc.update("delete from case_telegram where chat_id = ?", chat);
                send(chat, n > 0 ? "You will not get more messages here. የጉዳይ መልዕክቶች ከዚህ በኋላ አይላኩልዎትም።"
                                : "Nothing to stop. ምንም የሚቆም መልዕክት የለም።");
            } else {
                send(chat, "To follow your case, open the link or scan the QR code you were given at the office, then press Start.\n"
                        + "ጉዳይዎን ለመከተል በቢሮ የተሰጠዎትን አገናኝ ይክፈቱ ወይም QR ኮዱን ይቃኙ፣ ከዚያም Start ይጫኑ።");
            }
        } catch (Exception e) {
            log.warn("Telegram update could not be handled: {}", e.getClass().getSimpleName());
        }
    }

    private void linkChat(long chat, String tok) {
        if (!tok.matches("[A-Za-z0-9_-]{8,40}")) { send(chat, invalid()); return; }
        List<Long> ids = jdbc.queryForList("select id from church_case where telegram_token = ?", Long.class, tok);
        ChurchCase c = ids.isEmpty() ? null : cases.findById(ids.get(0)).orElse(null);
        if (c == null) { send(chat, invalid()); return; }
        jdbc.update("insert into case_telegram (case_id, chat_id) values (?, ?) on conflict do nothing", c.getId(), chat);
        String lang = langOf(c);
        String code = EthCal.code(c.getCode());
        send(chat, "EN".equals(lang)
                ? "Your case number is " + code + ". " + statusLine(c.getStatus(), "EN") + " We will message you here when it moves. Send /stop to stop. — Addis Ababa Diocese"
                : "የጉዳይ ቁጥርዎ " + code + " ነው። " + statusLine(c.getStatus(), "AM") + " ጉዳዩ ሲቀየር እዚህ እንልክልዎታለን። ለማቆም /stop ይላኩ። — የአዲስ አበባ ሀገረ ስብከት");
    }

    private static String invalid() {
        return "This link is not valid. Please ask the office for a new one. አገናኙ ልክ አይደለም። እባክዎ ከቢሮ አዲስ ይጠይቁ።";
    }

    // ---- progress messages ----

    /** Called when the progress of a case changes. */
    public void notifyStatus(ChurchCase c) {
        if (!enabled() || c == null || c.getId() == null) return;
        try {
            List<Long> chats = jdbc.queryForList("select chat_id from case_telegram where case_id = ?", Long.class, c.getId());
            if (chats.isEmpty()) return;
            String lang = langOf(c);
            String code = EthCal.code(c.getCode());
            String text = "EN".equals(lang)
                    ? "Case " + code + ": " + statusLine(c.getStatus(), "EN")
                    : "ጉዳይ " + code + "፦ " + statusLine(c.getStatus(), "AM");
            for (Long chat : chats) CompletableFuture.runAsync(() -> send(chat, text));
        } catch (Exception e) {
            log.warn("Telegram notice failed: {}", e.getClass().getSimpleName());
        }
    }

    private static String statusLine(CaseStatus s, String lang) {
        boolean en = "EN".equals(lang);
        if (s == CaseStatus.RESOLVED) return en ? "Your case is finished." : "ጉዳይዎ ተጠናቅቋል።";
        if (s == CaseStatus.COURT) return en ? "Your case is with the spiritual court." : "ጉዳይዎ በመንፈሳዊ ፍርድ ቤት ነው።";
        if (s == CaseStatus.REFERRED) return en ? "Your case is being handled by the responsible office." : "ጉዳይዎ ኃላፊነት ባለው መምሪያ እየታየ ነው።";
        return en ? "Your case is registered and waiting at the diocese." : "ጉዳይዎ ተመዝግቧል፤ በሀገረ ስብከቱ እየተጠበቀ ነው።";
    }

    private String langOf(ChurchCase c) {
        for (CaseParty p : c.getParties())
            if (p.getRole() == PartyRole.COMPLAINANT) return MessageLanguage.of(p.getPerson(), settings);
        return MessageLanguage.defaultOf(settings);
    }

    // ---- sending ----

    private HttpResponse<String> post(String method, String body) throws Exception {
        HttpRequest r = HttpRequest.newBuilder(URI.create("https://api.telegram.org/bot" + token + "/" + method))
                .timeout(Duration.ofSeconds(8)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
        return http.send(r, HttpResponse.BodyHandlers.ofString());
    }

    /** Sends one message to every Telegram account that follows the case. Returns how many were tried. */
    public int sendToCase(Long caseId, String text) {
        if (!enabled() || caseId == null) return 0;
        List<Long> chats = jdbc.queryForList("select chat_id from case_telegram where case_id = ?", Long.class, caseId);
        for (Long chat : chats) send(chat, text);
        return chats.size();
    }

    public boolean follows(Long caseId) {
        if (!enabled() || caseId == null) return false;
        Integer n = jdbc.queryForObject("select count(*) from case_telegram where case_id = ?", Integer.class, caseId);
        return n != null && n > 0;
    }

    private void send(long chat, String text) {
        if (!enabled()) return;
        try {
            String body = json.writeValueAsString(Map.of("chat_id", chat, "text", text, "disable_web_page_preview", true));
            HttpResponse<String> res = post("sendMessage", body);
            if (res.statusCode() == 403) jdbc.update("delete from case_telegram where chat_id = ?", chat); // the person blocked the bot
            else if (res.statusCode() >= 300) log.warn("Telegram message was not sent: HTTP {}", res.statusCode());
        } catch (Exception e) {
            log.warn("Telegram message was not sent: {}", e.getClass().getSimpleName());
        }
    }
}
