package com.churchdesk.util;

import java.util.Set;

/** The four positions every church needs: parish administrator, secretary, inspector and accountant. Their holders must have a name and a phone number. */
public final class KeyPositions {
    private KeyPositions() {}
    public static final Set<String> NAMES = Set.of("ደብር አስተዳዳሪ", "ጸሐፊ", "ቁጥጥር", "ሂሳብ ሹም");
    public static boolean is(String position) { return position != null && NAMES.contains(position.trim()); }
}
