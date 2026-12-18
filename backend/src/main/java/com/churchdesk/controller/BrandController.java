package com.churchdesk.controller;

import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** The logo shown in the app. Anyone can see it (the sign-in page needs it); only the administrator changes it. */
@RestController
public class BrandController {
    private static final int MAX_BYTES = 400_000;
    private static final List<String> TYPES = List.of("image/png", "image/jpeg", "image/webp");
    private final JdbcTemplate jdbc;
    public BrandController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record LogoIn(@NotBlank String dataUrl) {}

    private static final Map<String, String> NAME_DEFAULTS = Map.of(
            "name", "Client Management System", "nameAm", "የባለጉዳይ አስተዳደር ሥርዓት",
            "org", "Addis Ababa Diocese", "orgAm", "የአዲስ አበባ ሀገረ ስብከት");

    public record NamesIn(@jakarta.validation.constraints.Size(max = 120) String name, @jakarta.validation.constraints.Size(max = 120) String nameAm,
                          @jakarta.validation.constraints.Size(max = 120) String org, @jakarta.validation.constraints.Size(max = 120) String orgAm) {}

    private String setting(String key) {
        List<String> v = jdbc.query("select setting_value from app_setting where setting_key = ?", (rs, i) -> rs.getString(1), "brand." + key);
        return v.isEmpty() || v.get(0) == null || v.get(0).isBlank() ? NAME_DEFAULTS.get(key) : v.get(0);
    }

    /** Says whether a custom logo exists (`version` changes with each upload so browsers fetch the new one) and the names shown across the app. */
    @GetMapping("/api/public/brand")
    public ResponseEntity<Map<String, Object>> infoCached() {
        // the browser keeps the answer for a minute, so opening pages does not ask the server every time
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(java.time.Duration.ofSeconds(60)).cachePublic()).body(info());
    }

    private Map<String, Object> info() {
        List<Long> v = jdbc.query("select (extract(epoch from updated_at) * 1000)::bigint from app_brand where id = 1", (rs, i) -> rs.getLong(1));
        Map<String, Object> m = new java.util.LinkedHashMap<>();
        m.put("custom", !v.isEmpty()); m.put("version", v.isEmpty() ? 0 : v.get(0));
        for (String k : List.of("name", "nameAm", "org", "orgAm")) m.put(k, setting(k));
        return m;
    }

    @PutMapping("/api/brand/names") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public Map<String, Object> saveNames(@Valid @RequestBody NamesIn in) {
        Map<String, String> vals = Map.of("name", in.name() == null ? "" : in.name().trim(), "nameAm", in.nameAm() == null ? "" : in.nameAm().trim(),
                "org", in.org() == null ? "" : in.org().trim(), "orgAm", in.orgAm() == null ? "" : in.orgAm().trim());
        vals.forEach((k, val) -> jdbc.update("insert into app_setting (setting_key, setting_value) values (?, ?) "
                + "on conflict (setting_key) do update set setting_value = excluded.setting_value", "brand." + k, val));
        return info();
    }

    @GetMapping("/api/public/brand/logo")
    public ResponseEntity<byte[]> logo() {
        List<Object[]> r = jdbc.query("select logo_type, logo_data from app_brand where id = 1", (rs, i) -> new Object[] { rs.getString(1), rs.getBytes(2) });
        if (r.isEmpty()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType((String) r.get(0)[0]))
                .cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(30)).cachePublic()).body((byte[]) r.get(0)[1]);
    }

    @PutMapping("/api/brand/logo") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public Map<String, Object> save(@Valid @RequestBody LogoIn in) {
        String s = in.dataUrl();
        int comma = s.indexOf(',');
        if (!s.startsWith("data:") || comma < 0 || !s.substring(0, comma).endsWith(";base64"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose a picture file");
        String type = s.substring(5, comma - 7);
        if (!TYPES.contains(type)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The logo must be a PNG, JPG or WebP picture");
        byte[] bytes;
        try { bytes = Base64.getDecoder().decode(s.substring(comma + 1)); }
        catch (IllegalArgumentException e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That picture could not be read"); }
        if (bytes.length > MAX_BYTES) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The logo is too big. Use a picture under 400 KB");
        jdbc.update("insert into app_brand (id, logo_type, logo_data, updated_at) values (1, ?, ?, ?) "
                + "on conflict (id) do update set logo_type = excluded.logo_type, logo_data = excluded.logo_data, updated_at = excluded.updated_at",
                type, bytes, java.sql.Timestamp.from(Instant.now()));
        return info();
    }

    @DeleteMapping("/api/brand/logo") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public Map<String, Object> reset() {
        jdbc.update("delete from app_brand where id = 1");
        return info();
    }
}
