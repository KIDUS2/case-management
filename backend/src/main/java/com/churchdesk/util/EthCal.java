package com.churchdesk.util;

import java.time.LocalDate;

/** Ethiopian calendar (ዓ.ም) for messages: 13 months, 12 of 30 days and Pagume of 5 days (6 in a leap year). */
public final class EthCal {
    private static final long OFFSET = 1723856L;
    private static final String[] MONTHS_AM = { "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን" };
    private EthCal() {}

    /** "ታኅሣሥ 9 ቀን 2019 ዓ.ም" for a date. */
    public static String amharic(LocalDate date) {
        long j = date.toEpochDay() + 2440588L;
        long r = (j - OFFSET) % 1461, n = (r % 365) + 365 * (r / 1460);
        long y = 4 * ((j - OFFSET) / 1461) + r / 365 - r / 1460;
        int m = (int) (n / 30) + 1, d = (int) (n % 30) + 1;
        return MONTHS_AM[m - 1] + " " + d + " ቀን " + y + " ዓ.ም";
    }

    /** The case code as it is shown on screen: ABC-123. */
    public static String code(String code) { return code != null && code.length() == 6 ? code.substring(0, 3) + "-" + code.substring(3) : code; }
}
