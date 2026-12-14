package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import com.churchdesk.dto.common.Download;
import com.churchdesk.dto.response.CharityFileDto;
import com.churchdesk.dto.request.CharityDecisionIn;
import com.churchdesk.dto.request.CharityRequestIn;
import com.churchdesk.dto.response.CharityDto;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.CharityService;

@RestController
@RequestMapping("/api/charity")
public class CharityController {

    private final CharityService service;
    private final CurrentUser current;
    public CharityController(CharityService service, CurrentUser current) { this.service = service; this.current = current; }

    @GetMapping @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY','SERA_ASKIYAJIE','PAPAS')")
    public List<CharityDto> list(Authentication auth) { return service.list(current.get(auth)); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY','SERA_ASKIYAJIE','PAPAS')")
    public CharityDto create(@Valid @RequestBody CharityRequestIn in, Authentication auth) { return service.create(in, current.get(auth)); }

    @PostMapping("/{id}/reviewed") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public CharityDto reviewed(@PathVariable Long id, Authentication auth) { return service.markReviewed(id, current.get(auth)); }

    @PostMapping("/{id}/decision") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public CharityDto decide(@PathVariable Long id, @Valid @RequestBody CharityDecisionIn in, Authentication auth) { return service.decide(id, in, current.get(auth)); }

    @PostMapping("/{id}/given") @PreAuthorize("hasAnyRole('ADMIN','OFFICER','SERA_ASKIYAJIE','PAPAS')")
    public CharityDto given(@PathVariable Long id, Authentication auth) { return service.done(id, current.get(auth)); }

    @PostMapping("/{id}/files") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY','SERA_ASKIYAJIE','PAPAS')")
    public CharityFileDto addFile(@PathVariable Long id, @RequestParam("file") MultipartFile file, Authentication auth) throws IOException { return service.addFile(id, file, current.get(auth)); }

    @GetMapping("/files/{fileId}") @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY','SERA_ASKIYAJIE','PAPAS')")
    public ResponseEntity<Resource> file(@PathVariable Long fileId, Authentication auth) {
        Download d = service.loadFile(fileId, current.get(auth));
        MediaType type;
        try { type = d.contentType() == null ? MediaType.APPLICATION_OCTET_STREAM : MediaType.parseMediaType(d.contentType()); }
        catch (Exception e) { type = MediaType.APPLICATION_OCTET_STREAM; }
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(d.name(), StandardCharsets.UTF_8).build().toString())
                .contentType(type).body(d.resource());
    }

    @DeleteMapping("/files/{fileId}") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY','SERA_ASKIYAJIE','PAPAS')")
    public void deleteFile(@PathVariable Long fileId, Authentication auth) throws IOException { service.deleteFile(fileId, current.get(auth)); }
}
