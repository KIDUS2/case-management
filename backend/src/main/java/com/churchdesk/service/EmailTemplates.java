package com.churchdesk.service;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import com.churchdesk.model.Appointment;

/** The designed (HTML) email that carries the case number. Table layout and inline styles, so mail apps show it properly. */
final class EmailTemplates {
    private static final DateTimeFormatter EN_DATE = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.ENGLISH);
    private static final String INK = "#231a33", GREEN = "#1e6a31", GOLD = "#c99a2e", SOFT = "#f3f1e8", MUTE = "#6b6678";

    private EmailTemplates() {}

    /** lang: AM or EN (one language only). link and baseUrl may be null (no button, no logo). */
    static String caseNumber(String lang, String name, String code, List<Appointment> appts, String link, String baseUrl) {
        String shown = code.length() == 6 ? code.substring(0, 3) + "-" + code.substring(3) : code;
        boolean en = "EN".equals(lang), am = !en; // one language only
        StringBuilder b = new StringBuilder(4000);
        b.append("<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head>")
         .append("<body style=\"margin:0;padding:0;background:").append(SOFT).append(";font-family:'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Ethiopic','Abyssinica SIL',sans-serif;color:").append(INK).append("\">")
         .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:").append(SOFT).append("\"><tr><td align=\"center\" style=\"padding:24px 12px\">")
         .append("<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e3dfd0\">");
        // header
        b.append("<tr><td style=\"background:").append(INK).append(";padding:22px 28px;border-bottom:4px solid ").append(GOLD).append("\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\"><tr>");
        if (baseUrl != null)
            b.append("<td style=\"padding-right:14px\"><img src=\"").append(esc(baseUrl)).append("/emblem.png\" width=\"52\" height=\"52\" alt=\"\" style=\"display:block;border-radius:26px;background:#ffffff\"></td>");
        b.append("<td><div style=\"color:#ffffff;font-size:18px;font-weight:700;line-height:1.3\">").append(am ? "የጉዳይ መከታተያ ዴስክ" : "Church Case Desk").append("</div>")
         .append("<div style=\"color:#e3d7b4;font-size:13px;line-height:1.4\">").append(am ? "የአዲስ አበባ ሀገረ ስብከት" : "Addis Ababa Diocese").append("</div></td></tr></table></td></tr>");
        // body
        b.append("<tr><td style=\"padding:28px 28px 8px\">");
        String who = name == null || name.isBlank() ? null : esc(name.trim());
        if (am) b.append(p(18, true, who == null ? "ውድ ደንበኛችን፣" : "ውድ " + who + "፣"))
                 .append(p(15, false, "ያስጀመሩት ጉዳይ ተመዝግቧል። እባክዎ የጉዳይ ቁጥርዎን ያስቀምጡ፦"));
        if (am && en) b.append("<div style=\"height:6px\"></div>");
        if (en) b.append(p(am ? 15 : 18, !am, who == null ? "Dear customer," : "Dear " + who + ","))
                 .append(p(15, false, "The case you started has been registered. Please keep your case number:"));
        // the number
        b.append("<div style=\"margin:18px 0 6px;padding:20px 12px;text-align:center;background:").append(SOFT).append(";border:2px dashed ").append(GOLD).append(";border-radius:14px\">")
         .append("<div style=\"font-size:12px;color:").append(MUTE).append(";letter-spacing:1px;margin-bottom:6px\">")
         .append(am && en ? "የጉዳይ ቁጥር · CASE NUMBER" : am ? "የጉዳይ ቁጥር" : "CASE NUMBER").append("</div>")
         .append("<div style=\"font-family:Consolas,'Courier New',monospace;font-size:36px;font-weight:700;letter-spacing:6px;color:").append(GREEN).append("\">").append(esc(shown)).append("</div></div>");
        // appointments
        for (Appointment a : appts) {
            b.append("<div style=\"margin:14px 0;padding:14px 16px;border-left:5px solid ").append(GREEN).append(";background:#eef4ea;border-radius:8px\">");
            if (am) b.append("<div style=\"font-weight:700;font-size:15px\">ቀጠሮዎ፦ ").append(com.churchdesk.util.EthCal.amharic(a.getDate())).append(" · የቦታ ቁጥር ").append(a.getSpotNo()).append("</div>");
            if (en) b.append("<div style=\"font-weight:700;font-size:15px\">Your appointment: ").append(a.getDate().format(EN_DATE)).append(" · Spot number ").append(a.getSpotNo()).append("</div>");
            b.append("</div>");
        }
        // button
        if (link != null) {
            String label = am && en ? "ጉዳይዎን ይከታተሉ · Follow your case" : am ? "ጉዳይዎን ይከታተሉ" : "Follow your case";
            b.append("<div style=\"text-align:center;margin:22px 0 10px\"><a href=\"").append(esc(link)).append("\" style=\"display:inline-block;background:").append(GREEN)
             .append(";color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:12px\">").append(label).append("</a></div>")
             .append("<div style=\"text-align:center;font-size:12px;color:").append(MUTE).append(";word-break:break-all\">").append(esc(link)).append("</div>");
        }
        // note
        b.append("<div style=\"margin:22px 0 8px;padding-top:16px;border-top:1px solid #e3dfd0;font-size:13px;color:").append(MUTE).append(";line-height:1.6\">");
        if (am) b.append("ይህን ቁጥር ወይም የተመዘገበ ስልክ ቁጥርዎን በመጠቀም የጉዳይዎን ሁኔታ መከታተል ይችላሉ። ቁጥሩን ለሌላ ሰው አይስጡ።<br>");
        if (en) b.append("You can follow your case with this number or with your registered phone number. Please do not share the number with anyone.");
        b.append("</div></td></tr>");
        // footer
        b.append("<tr><td style=\"background:").append(SOFT).append(";padding:16px 28px;text-align:center;font-size:12px;color:").append(MUTE).append(";line-height:1.6\">")
         .append(am ? "የአዲስ አበባ ሀገረ ስብከት · የጉዳይ መከታተያ ዴስክ" : "Addis Ababa Diocese · Church Case Desk").append("<br>")
         .append(am && en ? "ይህ መልእክት በራስ-ሰር የተላከ ነው፤ እባክዎ አይመልሱ። · This message was sent automatically. Please do not reply."
                 : am ? "ይህ መልእክት በራስ-ሰር የተላከ ነው፤ እባክዎ አይመልሱ።" : "This message was sent automatically. Please do not reply.")
         .append("</td></tr></table></td></tr></table></body></html>");
        return b.toString();
    }

    /** The one-time code email: same look, the code in a big box and how long it works. */
    static String otp(String lang, String name, String otp, int minutes, String baseUrl) {
        boolean en = "EN".equals(lang), am = !en; // one language only
        String who = name == null || name.isBlank() ? null : esc(name.trim());
        StringBuilder b = new StringBuilder(3000);
        b.append("<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head>")
         .append("<body style=\"margin:0;padding:0;background:").append(SOFT).append(";font-family:'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Ethiopic','Abyssinica SIL',sans-serif;color:").append(INK).append("\">")
         .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr><td align=\"center\" style=\"padding:24px 12px\">")
         .append("<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e3dfd0\">")
         .append("<tr><td style=\"background:").append(INK).append(";padding:22px 28px;border-bottom:4px solid ").append(GOLD).append("\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\"><tr>");
        if (baseUrl != null)
            b.append("<td style=\"padding-right:14px\"><img src=\"").append(esc(baseUrl)).append("/emblem.png\" width=\"52\" height=\"52\" alt=\"\" style=\"display:block;border-radius:26px;background:#ffffff\"></td>");
        b.append("<td><div style=\"color:#ffffff;font-size:18px;font-weight:700;line-height:1.3\">").append(am ? "የጉዳይ መከታተያ ዴስክ" : "Church Case Desk").append("</div>")
         .append("<div style=\"color:#e3d7b4;font-size:13px;line-height:1.4\">").append(am ? "የአዲስ አበባ ሀገረ ስብከት" : "Addis Ababa Diocese").append("</div></td></tr></table></td></tr>")
         .append("<tr><td style=\"padding:28px 28px 8px\">");
        if (am) b.append(p(18, true, who == null ? "ውድ ደንበኛችን፣" : "ውድ " + who + "፣")).append(p(15, false, "ጉዳይዎን ለማየት ይህን የማረጋገጫ ኮድ ያስገቡ፦"));
        if (am && en) b.append("<div style=\"height:6px\"></div>");
        if (en) b.append(p(am ? 15 : 18, !am, who == null ? "Dear customer," : "Dear " + who + ",")).append(p(15, false, "Enter this verification code to see your case:"));
        b.append("<div style=\"margin:18px 0 6px;padding:20px 12px;text-align:center;background:").append(SOFT).append(";border:2px dashed ").append(GOLD).append(";border-radius:14px\">")
         .append("<div style=\"font-family:Consolas,'Courier New',monospace;font-size:40px;font-weight:700;letter-spacing:10px;color:").append(GREEN).append("\">").append(esc(otp)).append("</div></div>")
         .append("<div style=\"margin:22px 0 8px;padding-top:16px;border-top:1px solid #e3dfd0;font-size:13px;color:").append(MUTE).append(";line-height:1.6\">");
        if (am) b.append("ኮዱ ለ").append(minutes).append(" ደቂቃ ብቻ ያገለግላል። ለማንም አይስጡ። ይህን ኮድ ካልጠየቁ መልእክቱን ችላ ይበሉ።<br>");
        if (en) b.append("This code is valid for ").append(minutes).append(" minutes. Do not share it with anyone. If you did not ask for it, ignore this message.");
        b.append("</div></td></tr><tr><td style=\"background:").append(SOFT).append(";padding:16px 28px;text-align:center;font-size:12px;color:").append(MUTE).append(";line-height:1.6\">")
         .append(am ? "የአዲስ አበባ ሀገረ ስብከት · የጉዳይ መከታተያ ዴስክ" : "Addis Ababa Diocese · Church Case Desk").append("</td></tr></table></td></tr></table></body></html>");
        return b.toString();
    }

    /** An announcement: the subject as the title, the body as written (line breaks kept), and the button to follow the case. */
    static String notice(String lang, String name, String subject, String body, String link, String baseUrl) {
        boolean en = "EN".equals(lang), am = !en;
        String who = name == null || name.isBlank() ? null : esc(name.trim());
        StringBuilder b = new StringBuilder(3000);
        b.append("<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head>")
         .append("<body style=\"margin:0;padding:0;background:").append(SOFT).append(";font-family:'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Ethiopic','Abyssinica SIL',sans-serif;color:").append(INK).append("\">")
         .append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr><td align=\"center\" style=\"padding:24px 12px\">")
         .append("<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e3dfd0\">")
         .append("<tr><td style=\"background:").append(INK).append(";padding:22px 28px;border-bottom:4px solid ").append(GOLD).append("\"><table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\"><tr>");
        if (baseUrl != null)
            b.append("<td style=\"padding-right:14px\"><img src=\"").append(esc(baseUrl)).append("/emblem.png\" width=\"52\" height=\"52\" alt=\"\" style=\"display:block;border-radius:26px;background:#ffffff\"></td>");
        b.append("<td><div style=\"color:#ffffff;font-size:18px;font-weight:700;line-height:1.3\">").append(am ? "የጉዳይ መከታተያ ዴስክ" : "Church Case Desk").append("</div>")
         .append("<div style=\"color:#e3d7b4;font-size:13px;line-height:1.4\">").append(am ? "የአዲስ አበባ ሀገረ ስብከት" : "Addis Ababa Diocese").append("</div></td></tr></table></td></tr>")
         .append("<tr><td style=\"padding:28px 28px 8px\">")
         .append(p(18, true, who == null ? (am ? "ውድ ደንበኛችን፣" : "Dear customer,") : (am ? "ውድ " + who + "፣" : "Dear " + who + ",")))
         .append("<div style=\"margin:12px 0;padding:16px 18px;border-left:5px solid ").append(GOLD).append(";background:#faf6e8;border-radius:8px\">")
         .append("<div style=\"font-weight:700;font-size:16px;margin-bottom:8px\">").append(esc(subject)).append("</div>")
         .append("<div style=\"font-size:15px;line-height:1.6\">").append(esc(body).replace("\n", "<br>")).append("</div></div>");
        if (link != null) {
            b.append("<div style=\"text-align:center;margin:22px 0 10px\"><a href=\"").append(esc(link)).append("\" style=\"display:inline-block;background:").append(GREEN)
             .append(";color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:12px\">").append(am ? "ጉዳይዎን ይከታተሉ" : "Follow your case").append("</a></div>");
        }
        b.append("</td></tr><tr><td style=\"background:").append(SOFT).append(";padding:16px 28px;text-align:center;font-size:12px;color:").append(MUTE).append(";line-height:1.6\">")
         .append(am ? "የአዲስ አበባ ሀገረ ስብከት · የጉዳይ መከታተያ ዴስክ" : "Addis Ababa Diocese · Church Case Desk").append("<br>")
         .append(am ? "ይህ መልእክት በራስ-ሰር የተላከ ነው፤ እባክዎ አይመልሱ።" : "This message was sent automatically. Please do not reply.")
         .append("</td></tr></table></td></tr></table></body></html>");
        return b.toString();
    }

    private static String p(int size, boolean bold, String html) {
        return "<p style=\"margin:0 0 10px;font-size:" + size + "px;line-height:1.55;" + (bold ? "font-weight:700;" : "") + "\">" + html + "</p>";
    }

    /** The person's name and the address come from people and settings: never put them into the page as they are. */
    static String esc(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }
}
