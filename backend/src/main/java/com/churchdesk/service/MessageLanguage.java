package com.churchdesk.service;

import com.churchdesk.model.Person;

/** Each person gets their messages in one language: the one they chose (AM or EN), otherwise the administrator's default (Amharic). */
final class MessageLanguage {
    private MessageLanguage() {}

    static String defaultOf(SettingService settings) {
        return "EN".equals(settings.get(AppointmentService.SMS_LANGUAGE, "AM")) ? "EN" : "AM";
    }

    static String of(Person p, SettingService settings) {
        String chosen = p == null ? null : p.getMessageLang();
        return "EN".equals(chosen) || "AM".equals(chosen) ? chosen : defaultOf(settings);
    }
}
