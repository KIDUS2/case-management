package com.churchdesk.enums;

/** AT_SUBCITY: a sub-city is handling the case itself; the diocese does not see it yet. Cases the desk registers are ACCEPTED from the start. Cases a sub-city submits are PENDING until an officer or the administrator decides. */
public enum ReviewStatus { AT_SUBCITY, PENDING, ACCEPTED, RETURNED }
