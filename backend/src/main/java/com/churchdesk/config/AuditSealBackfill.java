package com.churchdesk.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import com.churchdesk.service.AuditService;

/** On start, audit lines written before sealing existed are sealed too, in order. */
@Component
public class AuditSealBackfill implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(AuditSealBackfill.class);
    private final AuditService audit;
    public AuditSealBackfill(AuditService audit) { this.audit = audit; }

    @Override
    public void run(ApplicationArguments args) {
        try { int n = audit.sealOld(); if (n > 0) log.info("Sealed {} older audit lines", n); }
        catch (Exception e) { log.warn("Could not seal older audit lines: {}", e.getMessage()); }
    }
}
