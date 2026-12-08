package com.churchdesk.model;

import jakarta.persistence.*;

/** A saved announcement text, in Amharic and English. {name}, {code} and {date} are filled in for each person. */
@Entity
@Table(name = "announcement_template")
public class AnnouncementTemplate {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private String name;
    @Column(name = "subject_am") private String subjectAm;
    @Column(name = "subject_en") private String subjectEn;
    @Column(name = "body_am", columnDefinition = "text") private String bodyAm;
    @Column(name = "body_en", columnDefinition = "text") private String bodyEn;
    @Column(name = "sort_no", nullable = false) private int sortNo;

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String v) { name = v; }
    public String getSubjectAm() { return subjectAm; }
    public void setSubjectAm(String v) { subjectAm = v; }
    public String getSubjectEn() { return subjectEn; }
    public void setSubjectEn(String v) { subjectEn = v; }
    public String getBodyAm() { return bodyAm; }
    public void setBodyAm(String v) { bodyAm = v; }
    public String getBodyEn() { return bodyEn; }
    public void setBodyEn(String v) { bodyEn = v; }
    public int getSortNo() { return sortNo; }
    public void setSortNo(int v) { sortNo = v; }
}
