package com.churchdesk.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.springframework.stereotype.Component;

/** Sends plain-text emails. In "log" mode (the default) nothing leaves the server; the email is only written to the log. */
@Component
public class EmailSender {
    private static final Logger log = LoggerFactory.getLogger(EmailSender.class);

    private final ObjectProvider<JavaMailSender> mail;
    private final String configuredMode;
    private final String from;
    private final String username;

    public EmailSender(ObjectProvider<JavaMailSender> mail, @Value("${app.mail.mode:log}") String mode,
                       @Value("${app.mail.from:}") String from, @Value("${spring.mail.username:}") String username) {
        this.mail = mail; this.configuredMode = mode; this.from = from; this.username = username;
    }

    /** "smtp" when a mail server is set up, otherwise "log". */
    public String mode() { return "smtp".equalsIgnoreCase(configuredMode) && mail.getIfAvailable() != null ? "smtp" : "log"; }

    /** Google shows app passwords as "abcd efgh ijkl mnop"; the spaces are not part of the password. */
    @jakarta.annotation.PostConstruct
    void cleanAppPassword() {
        JavaMailSender s = mail.getIfAvailable();
        if (s instanceof JavaMailSenderImpl impl && impl.getPassword() != null && impl.getHost() != null
                && impl.getHost().endsWith("gmail.com"))
            impl.setPassword(impl.getPassword().replaceAll("\\s+", ""));
    }

    public void send(String to, String subject, String text) throws Exception { send(to, subject, text, null); }

    /** A plain-text email, or (when html is given) a designed one that carries the plain text as its fallback. */
    public void send(String to, String subject, String text, String html) throws Exception { send(to, subject, text, html, "Church Case Desk · Addis Ababa Diocese"); }

    public void send(String to, String subject, String text, String html, String senderName) throws Exception {
        if (!"smtp".equals(mode())) { log.info("Email (not sent, log mode) to {}: {} / {}", to, subject, text); return; }
        String sender = !from.isBlank() ? from : username;
        JavaMailSender s = mail.getObject();
        if (html == null) {
            SimpleMailMessage m = new SimpleMailMessage();
            if (!sender.isBlank()) m.setFrom(sender);
            m.setTo(to); m.setSubject(subject); m.setText(text);
            s.send(m);
            return;
        }
        MimeMessage mm = s.createMimeMessage();
        MimeMessageHelper h = new MimeMessageHelper(mm, true, "UTF-8");
        if (!sender.isBlank()) h.setFrom(new InternetAddress(sender, senderName, "UTF-8"));
        h.setTo(to); h.setSubject(subject); h.setText(text, html);
        s.send(mm);
    }
}
