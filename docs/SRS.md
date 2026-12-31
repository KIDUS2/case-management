# Software Requirements Specification: Church Case Desk (Client Management System)

Dec 31, 2026 · Kidus

## 1. Introduction

This document specifies the requirements of the Church Case Desk, the Client Management System (የባለጉዳይ አስተዳደር ሥርዓት) of the Addis Ababa Diocese of the Ethiopian Orthodox Tewahedo Church (EOTC). It follows the structure of the EOTC Parishioners Management System and EOTC HR Management System SRS documents. It describes only how cases are registered and handled.

### 1.1 Purpose

The Church Case Desk registers, routes, decides and reports every case that a church member, an employee, a church or a sub-city brings to the diocese. It replaces paper files and verbal hand-offs between the front desk, the General Manager, the departments and Papas. The person who brought the case can follow its status by SMS or email.

### 1.2 Product Scope

Version 1 covers these areas:

- **Case registration:** the people on the case, the issues, documents, an optional appointment, a case code and a printed slip.
- **Appointments:** limited daily spots at the main desk and in departments.
- **Routing and decisions:** each issue goes to a department, and escalates to the General Manager and then to Papas.
- **Sub-city offices:** each sub-city registers and handles its own cases and sends them to the diocese when it needs the diocese.
- **Court and investigation:** issues taken to court, and investigation committees.
- **Documents and comments:** case files, requests to the person for more documents, and comments to the church.
- **Messages to the person:** the case number, the appointment and the outcome, by SMS or email.
- **Public status check:** the person checks the case with a one-time code sent by SMS or email.
- **Staff notifications and reports** on cases.
- **Administration:** users, roles and permissions, departments, option lists, settings, audit log and backups.

**Outside this document:** HR management, the employee directory and ID cards, finance, charity requests, and public notices and vacancies. They are separate modules of the same application. The only people data described here is the data registered on a case.

### 1.3 Definitions, Acronyms and Abbreviations

| Term | Meaning |
| --- | --- |
| EOTC | Ethiopian Orthodox Tewahedo Church |
| Case | One registered matter, with a short code such as SUJ-UJ6. A case holds one or more issues |
| Issue | One request inside a case, sent to one department. Issues have no code of their own |
| General Manager (ዋና ሥራ አስኪያጅ) | The manager of all departments, called Sera Askiyajie in the current interface. Receives new cases, distributes issues to departments and takes issues a department cannot finish |
| Papas | The head of the diocese, above the General Manager. Gives the final decision on issues passed up to him |
| Department | One of the diocese’s main offices (for example Finance or Legal) that solves issues |
| Sub-city | An administrative area of the diocese (ክፍለ ከተማ) with its own office, departments and churches |
| Sebeka Gubaye number | The registration number of a church member |
| Employee ID | The ID that an employee’s church has issued. It is optional on a case |
| Appointment | A booked day and spot for a person to come to the office (the former “queue”) |
| Weight | A configurable number that orders cases in a queue without using the urgent mark |
| ዓ.ም / GC | Ethiopian calendar / Gregorian calendar |
| OTP | A six-digit one-time code sent by SMS or email for the public status page |
| SRS | Software Requirements Specification |

### 1.4 Document Conventions

- Functional requirements are prefixed **FR-**, non-functional **NFR-**, interface **IR-**, constraints **CON-**.
- Each functional requirement uses “shall” for mandatory behaviour and “should” for desirable behaviour.
- Role names are written as they are in this document: Administrator, Reception, Officer, Department, Sub-city, General Manager, Papas.
- Every screen has an English and an Amharic version. Any text in this document in quotation marks is a label from the interface.

### 1.5 Intended Audience

| Reader | What to read |
| --- | --- |
| Diocese management and department heads | Sections 1, 2 and 3.1 |
| Project manager and system analyst | The whole document |
| Developers | Sections 3, 4 and 5 |
| Testers | Section 3 (every FR and NFR is a test case) |
| Trainers writing the role manuals | Sections 2.3 and 3.1 |

### 1.6 References

- EOTC Parishioners Management System SRS (v1, July 2025).
- EOTC HR Management System SRS.
- The Case Desk bug report of 17–18 December 2026 (36 items), used to confirm behaviour.
- The source repository, KIDUS2/case-management.

### 1.7 Problem Statement

Cases reach the diocese on paper and by word of mouth. A person who comes to the diocese cannot see where the case is. A department cannot tell what the General Manager has already decided. Urgent marks are overused, so simple cases wait behind long ones. When the same person comes again, nobody can easily find the earlier cases. Sub-city offices send cases up with no common format, and replies are lost. There is no audit trail and no backup.

### 1.8 Objectives

1. **One record per person and case:** a person is registered once and every case, appointment and message attaches to that record.
2. **Visible status:** staff and the person can see where a case is and who holds it.
3. **Fair queues:** appointments have daily limits and cases are ordered by a configurable weight.
4. **Clear authority:** each role sees and does only what its role allows. Escalation runs department, then General Manager, then Papas.
5. **Communication:** the person is told the case number, the appointment and the outcome by SMS or email.
6. **Trust:** every important action is logged in a tamper-evident audit log.
7. **Continuity:** data is backed up automatically and cases can be registered when the connection is poor.

### 1.9 Limits (Version 1)

- **Web only:** the product is a responsive web application for desktop, tablet and phone browsers. There is no native mobile app.
- **SMS gateway:** SMS goes through a gateway that the administrator sets up. Ethio Telecom is one option and any other provider with an HTTP interface can be used. Until a gateway is connected, SMS is only written to the server log. Email works now.
- **Offline mode:** only case registration works offline. The browser queues new cases and sends them when the connection returns, and the server drops duplicates. Other screens need a connection.
- **Authentication:** the built-in login is used. Keycloak is planned for a later version.
- **No accounts for the public:** a person who brings a case has no login. They use only the public status page and the messages they receive.

### 1.10 Project Team and Responsibilities

| Role | Who | Responsibility |
| --- | --- | --- |
| Provider | Bole Hohite Birhan St. Mercy Cathedral Sunday School, in collaboration with the Addis Ababa Deacons' Management | Provides the system to the diocese and owns the product |
| Manager | Surafel Gulet | Manages the project and the system, sets priorities and approves releases |
| Developer | Kidus Tewahade | Designs and builds the system, deploys it and fixes defects |
| Support | Wesenyeleh and Natinal (support team) | Helps users, trains staff, takes problem reports and passes defects to the developer |

Problems found by users go first to the support team. Defects that the support team cannot solve go to the developer, and the manager decides the order of work.

## 2. Overall Description

### 2.1 Product Perspective

The Case Desk is one web application with a single central database. Diocese staff and sub-city offices sign in to it. A person who brings a case does not sign in. They receive messages and use one public page to check the status. The system talks to three external services: an email server, an SMS gateway (any provider the diocese chooses, for example Ethio Telecom) and the Telegram Bot API.

A case moves through three levels of authority. The department handles it first. An issue the department cannot finish goes to the General Manager. An issue the General Manager cannot decide goes to Papas, the head of the diocese, who is above the General Manager and gives the final decision. Sub-city offices run the same flow inside their own sub-city and send a case up only when the diocese is needed.

```mermaid
flowchart LR
    Desk["Registered at the desk"] -->|sent| Dept["Department (level 0)"]
    Dept -->|cannot finish| GM["General Manager (level 1)"]
    GM -->|cannot decide| Papas["Papas (level 2, final)"]
    Dept -->|decides| Done(["Resolved when every issue is resolved"])
    GM -->|decides| Done
    Papas -->|final decision| Done
```

Registered at the desk\
Department · Level 0\
General Manager · Level 1\
Papas · Level 2, final\
Resolved · when every issue · is resolved\
sent\
cannot finish\
cannot decide\
decides\
decides\
final decision

The desk never closes an issue. A department that passes an issue up can no longer close it, and is told the decision when it is made.

### 2.2 Product Functions

| Function | What the system does |
| --- | --- |
| Case registration | Registers a person or a group, the issues, documents and an optional appointment, and prints a case slip with a QR code |
| Appointments | Books limited daily spots at the main desk and in departments |
| Routing and decisions | Sends each issue to a department, escalates to the General Manager and Papas, and derives the case status from its issues |
| Sub-city handling | Lets a sub-city register, route and decide its own cases, send cases to the diocese, and receive cases from it |
| Court and investigation | Marks issues taken to court, tracks acknowledgment, and runs investigation committees |
| Documents | Stores case files, previews them in the app, and requests more documents from the person |
| People on cases | Registers each person once and shows every case a person is on |
| Messaging | Sends the case number, the appointment and the outcome to the person by SMS or email (Telegram as an extra channel), with a message log |
| Public status | Lets a person check a case with a code sent by SMS or email |
| Reporting | Summary and dashboard, each with date and status filters |
| Administration | Users, roles, permissions, departments, option lists, weights, settings, audit log, backups |

### 2.3 User Classes and Characteristics

| Role | Responsibilities | Access |
| --- | --- | --- |
| Administrator (IT department) | Configures the system, manages users and permissions, corrects data entry mistakes, works cases like the desk | Full access to every page and case |
| Reception | Registers visitors at the door, books appointments, refers issues, sends the case number | Registration and appointments. Once a case has left the desk, view status only |
| Officer | Handles and resolves cases, marks issues taken to court | Cases of the diocese |
| Department staff | Solve the issues sent to their own department | Only issues of their own department |
| General Manager | Manages the departments, distributes new cases, takes issues a department cannot finish | Every case. Full access like the administrator |
| Papas | Head of the diocese, above the General Manager. Gives the final decision on issues passed up to him | Every case. Full access like the administrator |
| Sub-city office and staff | Submit and manage cases of churches in their own sub-city and its departments | Only cases of their own sub-city |
| Person who brought the case (no login) | Receives messages, checks the case status | Public status page only |

Staff are expected to have basic to moderate computer skills. Training reaches five people first, who then train managers and after that all users. Full use begins after two weeks of training.

## 3. Specific Requirements

### 3.1 Functional Requirements

#### 3.1.1 Authentication and Session

- **FR-AUTH-001:** The system shall sign users in with a username and password and issue a signed token that expires after 8 hours.
- **FR-AUTH-002:** The system shall sign a user out after 30 minutes without mouse or keyboard use.
- **FR-AUTH-003:** The system shall force a new password at first sign-in when an administrator created or reset the account.
- **FR-AUTH-004:** Passwords shall be stored hashed. The system shall never show or return a stored password.
- **FR-AUTH-005:** Changing the language or calendar shall not sign the user out or erase a half-filled form.
- **FR-AUTH-006:** Errors and confirmations shall appear inside the app (dialogs and toasts), never as browser pop-ups.

#### 3.1.2 User, Role and Permission Management

- **FR-USR-001:** An administrator shall create, edit, stop (“Stopped service”), restore and delete user accounts. A deleted user shall disappear from lists and stay in the database.
- **FR-USR-002:** Each user shall have one role: Administrator, Officer, Reception, Department, Sub-city, General Manager or Papas.
- **FR-USR-003:** Only an administrator shall change a user’s role and job title. A user shall not edit these on their own profile.
- **FR-USR-004:** The administrator shall set, in Settings, which pages each role may view, create, change and delete.
- **FR-USR-005:** A user who works for a department shall be linked to that department, and a user who serves in more than one department shall be able to switch between them.
- **FR-USR-006:** The General Manager and Papas shall have access equal to the administrator on cases.
- **FR-USR-007:** The system shall hide any button or menu item that the signed-in role may not use, instead of showing it and failing with a refusal.
- **FR-USR-008:** The administrator shall be able to give a user the extra right to see the whole message log or to send announcements about cases.

#### 3.1.3 Case Registration

- **FR-CASE-001:** Reception, Officer, the General Manager, Papas and the administrator shall register a case for one person or for a group of people who file it together.
- **FR-CASE-002:** The system shall give each registered case a short unique code with a dash (for example SUJ-UJ6). Staff shall be able to type this code to open the case. Issues inside the case shall not have codes of their own.
- **FR-CASE-003:** A case shall hold one or more issues. One person shall be able to have many cases and many issues.
- **FR-CASE-004:** Before registering, the user shall be able to find an existing person by name (with or without a title), phone number, ID or Sebeka Gubaye number, and pick that person instead of creating a duplicate.
- **FR-CASE-005:** The Sebeka Gubaye number shall be mandatory for church members. When the number is already registered, the system shall fill in the person’s details and not create a second record.
- **FR-CASE-006:** The Employee ID shall be optional. When it is entered for a person who is already registered, the system shall fill in the person’s details.
- **FR-CASE-007:** A person’s name shall be taken as three parts in Amharic: name, father’s name, grandfather’s name.
- **FR-CASE-008:** Each case shall require at least one attached file. The issue description shall be optional.
- **FR-CASE-009:** Fields that are mandatory shall be marked with a red star.
- **FR-CASE-010:** The user shall choose the type of each issue from a list that mirrors the departments. The form shall state who chooses the department.
- **FR-CASE-011:** Registration shall be allowed to send an issue straight to a department when the setting for Reception allows it. Otherwise the issue shall go to the General Manager.
- **FR-CASE-012:** After saving, the system shall show the case code and a printable slip with a QR code that leads to the Telegram link for the case.
- **FR-CASE-013:** Church members who are not employees shall be able to bring a case about employees.
- **FR-CASE-014:** A case shall be registered offline when the connection is lost. The browser shall queue it and send it when the connection returns. The server shall not create a duplicate.
- **FR-CASE-015:** The system shall warn before cancelling a form with entered data, and ask “Are you sure?” with a note that the data will be removed.

#### 3.1.4 Appointments

- **FR-APP-001:** The system shall limit the number of appointment spots per day at the main desk. This limit shall be hard: no booking beyond it.
- **FR-APP-002:** Each department shall have morning and afternoon spots. These limits shall be soft: a booking over the limit shall go through and notify the administrator.
- **FR-APP-003:** A case registration shall not be an appointment. Cases shall normally be forwarded to the department the day before, so the manager need not accept them. A separate manager appointment shall be booked only when the person insists on the head manager.
- **FR-APP-004:** An appointment shall have the status Booked, Arrived or Cancelled.
- **FR-APP-005:** An urgent case shall be able to move an appointment to the next week, and the system shall tell the person.
- **FR-APP-006:** The Appointments page shall list the day’s appointments for the desk. Reception shall open only the cases it is allowed to open.
- **FR-APP-007:** Closed days shall not be offered. The day list shall show the free spots.

#### 3.1.5 Case Flow, Routing and Decisions

- **FR-FLOW-001:** Each issue shall have the status New (with the desk), Referred (sent to a department), Court or Resolved. The case status shall be derived from its issues and shall be Resolved only when all issues are resolved.
- **FR-FLOW-002:** Each issue shall have a handler level: 0 department, 1 General Manager, 2 Papas.
- **FR-FLOW-003:** Departments shall serve issues in queue order, ordered by weight, unless the department sets an issue aside.
- **FR-FLOW-004:** A department shall be able to pass an issue up to the General Manager with a reason. After that it shall not close the issue itself.
- **FR-FLOW-005:** The department that passed an issue up, and the General Manager if the issue passed through that office, shall be notified of the final decision.
- **FR-FLOW-006:** The General Manager shall be able to forward an issue to a department or to Papas. An issue shall be forwarded only while its handler level is 0.
- **FR-FLOW-007:** Only the department, the General Manager or Papas shall resolve an issue, and the role that gave the final decision shall be recorded as the decider.
- **FR-FLOW-008:** When a user resolves one issue and other issues of the case are still open, the system shall warn before saving.
- **FR-FLOW-009:** An administrator, the General Manager or Papas shall be able to reopen a resolved issue.
- **FR-FLOW-010:** Urgent marking shall be allowed, and the history shall name the person who marked it and their role.
- **FR-FLOW-011:** A case type shall have a configurable weight in Settings. The administrator shall override the weight per case. The weight shall only order the queue.
- **FR-FLOW-012:** An issue that a department has not solved within the set number of days shall be escalated and a notification sent.
- **FR-FLOW-013:** An officer or leader shall mark an issue taken to court and shall be able to acknowledge it. Every role that may acknowledge shall be notified when one is waiting.
- **FR-FLOW-014:** Investigation committees shall be able to be formed for a case, with their findings recorded.
- **FR-FLOW-015:** Every change on a case shall be written to its Activity history with the user, the role and the time.
- **FR-FLOW-016:** Long cases shall not block simple ones: a case that waits for a document or a reply shall not hold the queue.

#### 3.1.6 Sub-city Offices

- **FR-SUB-001:** A sub-city user shall register cases only for churches in its own sub-city. The church list shall show only those churches.
- **FR-SUB-002:** A sub-city case shall stay with the sub-city. The sub-city shall send each issue to one of its own departments and decide on its own cases like the head office.
- **FR-SUB-003:** The sub-city shall send a case to the diocese when it needs the diocese. The case shall then wait for review until the diocese accepts or returns it, and the sub-city shall be told.
- **FR-SUB-004:** The diocese shall be able to send a case down to a sub-city, and the sub-city’s solution shall be reported back to the diocese.
- **FR-SUB-005:** Notifications coming from a sub-city shall go to a separate inbox for the administrator.
- **FR-SUB-006:** A sub-city shall manage its own departments and the staff accounts for them.
- **FR-SUB-007:** The sub-city shall be able to look up a registered person by Sebeka Gubaye number as the diocese does.

#### 3.1.7 Documents, Comments and Requests for Documents

- **FR-DOC-001:** Users shall upload files to a case and preview them inside the app without downloading.
- **FR-DOC-002:** A department shall be able to ask the person for more documents. The request shall appear on the case and in the person’s messages.
- **FR-DOC-003:** Staff shall be able to send comments to the church about a case or one issue. The comment shall name the issue by its type name, not by an internal code, in the language of the screen.
- **FR-DOC-004:** The office that sent a comment shall be able to record the church’s reply and attach the church’s letter.
- **FR-DOC-005:** The administrator shall decide a church reply with the choice “The church agrees” or “The church does not agree”, and everyone concerned shall be told.

#### 3.1.8 People on Cases

- **FR-PPL-001:** Each person on a case shall be registered once and found again by name, phone, ID or Sebeka Gubaye number.
- **FR-PPL-002:** A person’s record shall hold the three-part name, mother’s name, gender, phone, email, church, and the Sebeka Gubaye number or Employee ID.
- **FR-PPL-003:** The phone number shall have 10 digits and begin with 09 or 07. The system shall refuse any other number.
- **FR-PPL-004:** A People on cases page shall list every person who appears on a case, with filters and the cases each person is on, and shall let the user download the list as CSV.
- **FR-PPL-005:** Titles (such as Ato, Deacon, Kesis, Melake Birhan) shall be shown as names in the list and shall be added by the administrator, also from the case form.
- **FR-PPL-006:** The record shall keep the preferred language and the available contact channels (SMS, email, Telegram) of the person, so that messages go to the right place.

#### 3.1.9 Messaging and Notifications

- **FR-MSG-001:** After a case is saved, the system shall send the person the case number and the appointment day by email or SMS. The system shall try email first and SMS as backup. This rule shall be configurable.
- **FR-MSG-002:** Staff shall be able to resend the case number, only after the person has spoken to the front desk or the administrator.
- **FR-MSG-003:** The system shall send a Telegram message to a person who followed the case through the QR code or link on the slip.
- **FR-MSG-004:** The system shall tell the person when the last issue of the case is resolved, in the language the person chose, by an available channel.
- **FR-MSG-005:** All Amharic messages shall show dates in the Ethiopian calendar.
- **FR-MSG-006:** SMS shall go through a gateway that the administrator configures (address, user, sender and message template). Any provider with an HTTP interface may be used, for example Ethio Telecom. Until a gateway is connected, SMS shall be recorded as “Prepared only” in the message log.
- **FR-MSG-007:** The message log shall list every message with channel, status and sender. A user without the message-log right shall see only the messages they sent.
- **FR-MSG-008:** Announcements shall let staff send one message to the people on one case or on a group of cases, for example when an appointment is moved. The purposes shall be configurable in Settings.
- **FR-MSG-009:** Each user shall have a notification inbox with the case, the reason and a link to open the case. A notification shall go to every role that can act on it.

#### 3.1.10 Public Status Check

- **FR-PUB-001:** A person shall be able to check a case on the Check my case page with the case number or the phone number. The system shall send a six-digit one-time code by SMS or email (or Telegram, if the person follows the case there) and the person shall enter it.
- **FR-PUB-002:** The public page shall show only the status steps (Registered, Sent to an office, Appointment, Decision), the appointment and what is needed from the person.
- **FR-PUB-003:** The public page shall never show staff data, other people on the case, or case files.

#### 3.1.11 Reports and Dashboards

- **FR-RPT-001:** Every list for every user shall have filters for date and status.
- **FR-RPT-002:** The Summary shall show the resolved percentage, items waiting for each role, and church replies waiting for the administrator.
- **FR-RPT-003:** The Dashboard shall show cases in the chosen period and how many are still being handled.
- **FR-RPT-004:** Counts on the Summary and on the case list shall agree for the same filter.
- **FR-RPT-005:** The status shown in the case list shall be the real position of the case, such as “With the General Manager” or “With Papas”, and not only “In a department”.

#### 3.1.12 Administration, Audit and Backup

- **FR-ADM-001:** The administrator shall manage departments, the 24 main offices, with add, rename and switch-off.
- **FR-ADM-002:** Option lists (who the person is, titles, issue types, announcement purposes) shall be editable in Settings and searchable in forms.
- **FR-ADM-003:** Settings shall be grouped in categories. They shall include the system name, the organisation name, the logo, the language and message rules, and weights.
- **FR-ADM-004:** The administrator shall correct data entry mistakes on cases and people. Each correction shall be logged.
- **FR-ADM-005:** The audit log shall record logins and every important change with the user, the time and the case code, written with the dash (SUJ-UJ6).
- **FR-ADM-006:** The audit log shall be tamper-evident. The system shall show “The log is intact” with the number of lines checked, or name the first line that was changed or removed.
- **FR-ADM-007:** The system shall back up the database every night at 02:00, keep copies for 30 days and copy them to a second place when one is set.
- **FR-ADM-008:** A page shall show the last backup and whether a second copy is set.

### 3.2 External Interface Requirements

#### 3.2.1 User Interfaces

- **IR-UI-001:** The interface shall be a web application that fills the whole screen and works on desktop, tablet and phone.
- **IR-UI-002:** Every screen shall be available in English and Amharic. In Amharic, all text shall be Amharic, including notifications and messages.
- **IR-UI-003:** A switch shall change dates between the Ethiopian and the Gregorian calendar, and date inputs shall follow the choice without reloading the page.
- **IR-UI-004:** The interface shall offer a light and a dark theme and use the EOTC emblem and its colours. No emoji icons shall be used.
- **IR-UI-005:** All screens shall use one set of components and one font. The administrator shall be able to change the logo and the system name.
- **IR-UI-006:** Forms shall mark required fields, show validation messages next to the field, and keep entered data when the language changes.
- **IR-UI-007:** Lists shall support filters, search, paging and opening a case in a new tab.
- **IR-UI-008:** The wording shall be plain and non-technical, especially for departments.

#### 3.2.2 Hardware Interfaces

- **IR-HW-001:** The system shall work on standard office computers and phones with a current browser.
- **IR-HW-002:** Printing of case slips shall work on standard printers.
- **IR-HW-003:** A phone camera shall be usable to scan the QR code on a slip.

#### 3.2.3 Software Interfaces

| Interface | Use | Status |
| --- | --- | --- |
| PostgreSQL | Primary database, with Flyway migrations | In use |
| SMTP email server (Gmail for testing) | Case number, appointment and outcome mail, and status codes | In use |
| SMS gateway (provider is a setting, for example Ethio Telecom) | SMS to people and staff, and status codes | To be connected |
| Telegram Bot API | Case follow messages and QR link, with a webhook | In use |
| Disk or object storage | Uploaded files and backups | In use |
| Keycloak | Single sign-on | Planned |

#### 3.2.4 Communications Interfaces

- **IR-COM-001:** The browser shall talk to the server only over HTTPS, using a JSON REST API under /api.
- **IR-COM-002:** The Telegram webhook shall be a path that contains a secret, and requests without the secret shall be refused.
- **IR-COM-003:** The public page shall use its own endpoints that never return staff data.
- **IR-COM-004:** The SMS gateway shall be called over HTTP with settings (address, user, password, sender, body template and content type) kept in the host’s configuration, so that the provider can be changed without changing the code.

### 3.3 Non-Functional Requirements

#### 3.3.1 Performance

- **NFR-PERF-001:** A page shall load in under 3 seconds on a normal connection once the server is running.
- **NFR-PERF-002:** A search or list shall return in under 2 seconds for up to 100,000 cases and people.
- **NFR-PERF-003:** Saving a case shall finish within 1 second, not counting file upload.
- **NFR-PERF-004:** The system shall support the diocese’s desk, departments and about 260 churches in use at the same time.
- **NFR-PERF-005:** Lists shall load in pages so that a long list does not slow the screen.

#### 3.3.2 Security

- **NFR-SEC-001:** All traffic shall use HTTPS and signed tokens shall be checked on every request.
- **NFR-SEC-002:** Access shall be enforced on the server by role, by department and by sub-city. The server shall refuse what the interface hides.
- **NFR-SEC-003:** The system shall protect against SQL injection and cross-site scripting, and shall limit failed sign-ins.
- **NFR-SEC-004:** Secrets (database URL, token key, mail password, Telegram token, SMS gateway password) shall be kept in the host’s environment variables and never in the code.
- **NFR-SEC-005:** The audit log shall be hash-chained so that any change or removal is detected.
- **NFR-SEC-006:** The public status page shall limit one-time code requests and shall not confirm that a case exists to a person who cannot prove the contact detail.
- **NFR-SEC-007:** Test and demo accounts shall be deleted before real data is entered.

#### 3.3.3 Usability

- **NFR-USAB-001:** A trained desk clerk shall register a simple case in under 3 minutes.
- **NFR-USAB-002:** Each role shall see only the menu items it needs.
- **NFR-USAB-003:** Error messages shall say what went wrong and what to do, in the screen’s language.
- **NFR-USAB-004:** A user manual per role, with screenshots and steps, shall be provided in Amharic and English.

#### 3.3.4 Reliability and Availability

- **NFR-REL-001:** Uptime during office hours shall be at least 99%.
- **NFR-REL-002:** Backups shall run every night, and a restore shall be tested before go-live.
- **NFR-REL-003:** Data loss after a failure shall not exceed one day of work.
- **NFR-REL-004:** The system shall keep working when SMS or email fails. The failure shall be shown in the message log and the case shall not be blocked.
- **NFR-REL-005:** Because internet is sometimes unreliable, the system shall queue cases registered offline in the browser and send them when the connection returns, without creating duplicates. Offline work on other screens is a later release.

#### 3.3.5 Maintainability

- **NFR-MAINT-001:** The backend shall be organised in layers: controller, service, model, repository, dto, enums, config, exception, security and util.
- **NFR-MAINT-002:** Every database change shall be a numbered Flyway migration, and the application shall validate the schema at start.
- **NFR-MAINT-003:** Configuration shall be in application.properties with environment variable overrides.
- **NFR-MAINT-004:** All interface text shall come from one English-to-Amharic dictionary, so that a missing translation is easy to find.

#### 3.3.6 Portability

- **NFR-PORT-001:** The application shall run in a container on any host that provides Java 21 and PostgreSQL.
- **NFR-PORT-002:** The frontend shall work in current Chrome, Edge, Firefox, Safari and Brave.

### 3.4 Other Requirements

#### 3.4.1 Cultural and Linguistic

- **NFR-CUL-001:** The interface and the printed slips shall use the EOTC emblem, Ethiopian Orthodox titles and the names the church uses for its offices.
- **NFR-CUL-002:** The Ethiopian calendar shall be a first-class choice for entering, showing, filtering and printing dates, in messages as well.
- **NFR-LING-001:** Amharic shall be fully supported in forms, search and messages. Names shall be stored in the script they were typed in.
- **NFR-LING-002:** The English interface shall write “Sub-city” and the Amharic interface ክፍለ ከተማ.

#### 3.4.2 Legal and Regulatory

- **NFR-LEG-001:** The system shall follow Ethiopian data protection rules and the EOTC’s own rules for church records.
- **NFR-LEG-002:** Personal data shall be shown only to roles that need it, and every opening of a case shall be recorded.
- **NFR-LEG-003:** Records shall be kept as long as the church’s rules require, and exportable in standard formats for an audit.

### 3.5 Design and Implementation Constraints

- **CON-TECH-001:** The backend shall be Spring Boot 3 on Java 21 with JPA, Flyway and PostgreSQL. The frontend shall be React 18 with Vite.
- **CON-REPO-001:** The code shall live in one repository with backend and frontend folders.
- **CON-HOST-001:** Hosting is limited to free tiers for the test site. Each host’s resource limit shall be known (Render free: 512 MB memory, sleeps after 15 minutes idle).
- **CON-DATA-001:** Production shall not use demo accounts or test data.
- **CON-UX-001:** A change to the interface shall be shown first and applied after approval, one screen at a time.
- **CON-AUTH-001:** The built-in login shall stay until Keycloak is introduced.

## 4. Conceptual Data Model

The model centres on the case and the person. The tables below are the main entities for case handling, grouped by area.

| Area | Entity | Meaning and main relationships |
| --- | --- | --- |
| Cases | ChurchCase | One registered case with its code, status, church, sub-city and weight. Has many issues, parties, files and events |
| Cases | CaseIssue | One issue sent to one department, with status, handler level, who decided and when. Belongs to one case |
| Cases | CaseParty | Joins a Person to a case with a role (for example the person who brought it, or the person concerned) |
| Cases | CaseEvent | One line of activity history: who did what, in which role, when |
| Cases | CaseFile, CaseDocumentRequest | Uploaded files, and requests to the person for more documents |
| Cases | CaseLink, CaseGrant | A link between two cases, and a grant that lets a named user open one case |
| Cases | Investigation, SubcityReferral | An investigation committee on a case, and a case sent between a sub-city and the diocese |
| Cases | Appointment | A booked day and spot with the status Booked, Arrived or Cancelled. Belongs to a person and a case |
| People | Person | A person registered once, with Sebeka Gubaye number or Employee ID, three-part name, phone and email. Can be on many cases |
| Organisation | Church, Department | A church with its sub-city, and a main office of the diocese or of a sub-city that receives issues |
| Users | AppUser | A staff account with role, department, status and a deleted flag |
| Messaging | SmsMessage, Notification, Announcement | Every message sent with channel and status, in-app notifications, and announcements about cases |
| Messaging | Telegram link, status one-time code | A per-case Telegram token and follow list, and the codes for the public status page |
| System | AppSetting, OptionItem, AuditLog | Settings, configurable lists (titles, issue types), and the hash-chained audit log |

Key rules on the model:

- A person is unique by Sebeka Gubaye number or Employee ID. A second record for the same person shall not be created.
- The case code is unique. Issues have no code, and the case status is computed from them.
- Dates are stored in one calendar form and converted for display.
- A deleted user is flagged and hidden, never removed from the table.
- The audit log is append-only, and each line holds a seal of the previous line.

## 5. System Architecture

The system is a three-tier web application: a browser interface, a stateless application server and one database. Staff and the public reach it through the same server, and the server sends messages out through email, SMS and Telegram.

```mermaid
flowchart LR
    Staff["Staff users (7 roles)"] --> Web["React web app"]
    Public["Church members (public status page)"] --> Web
    Web -->|HTTPS| API["Spring Boot API: roles and access, case flow, audit"]
    API --> DB[("PostgreSQL, Flyway migrations")]
    API --> Files["Files and backups"]
    API --> Email["Email (SMTP)"]
    API --> SMS["SMS gateway (any provider)"]
    API --> TG["Telegram Bot API"]
```

Staff users · 7 roles\
Church members · public pages\
React web app · two languages\
HTTPS\
Spring Boot API · roles and access · case flow, audit\
PostgreSQL · Flyway migrations\
Files and backups · nightly copy\
Email · SMTP\
SMS · any gateway\
Telegram · Bot API

The browser app and the public pages share one API. The email, SMS and Telegram links are outbound only, except the Telegram webhook, which calls back into the API.

### 5.1 Technology Stack (v1)

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, hash-based routes, one component kit, English and Amharic dictionary |
| Backend | Spring Boot 3.3, Java 21, Spring Security with signed tokens, Spring Data JPA (Hibernate) |
| Database | PostgreSQL, schema versioned with Flyway, schema validated at start |
| Messaging | SMTP email, HTTP SMS gateway (any provider, set in configuration), Telegram Bot API with webhook |
| Files and backups | File storage on disk (or object storage), nightly pg\_dump with 30-day retention |
| Packaging | Docker image built with Maven, started by an entrypoint that reads DATABASE\_URL |
| Test hosting | Render (backend as a Docker web service, frontend as a static site) with a Neon PostgreSQL database |

### 5.2 Justification for Building from Scratch

- **Diocese structure:** the three levels of authority (department, General Manager, Papas), the sub-city model and the 24 main offices are not supported by generic case or ticket software.
- **One record per person:** the same person comes back with new cases, and every case, appointment and message must attach to one record.
- **Language and calendar:** Amharic throughout, Ethiopian calendar dates and EOTC titles need deep integration.
- **Local messaging:** SMS through a local gateway, email first with SMS as backup, and a Telegram bot with a printed QR code are part of the workflow.
- **Ownership:** the diocese owns the code and avoids licence fees and vendor lock-in.

### 5.3 Sequence Example: Registering a Case

1. Reception searches for the person. If found, the system fills in the details. If not, Reception enters them.
2. Reception adds the issues, attaches a file and, if allowed, picks a department or an appointment day.
3. The browser validates the form and posts it to the server.
4. The server checks the token and the role, validates the data again, creates the case code and saves the case, issues, party records and file in one transaction.
5. The server writes the audit line and the activity history.
6. The server sends the case number by the configured channel (email or SMS) and prepares the slip with its QR code.
7. The screen shows the code, the appointment and the slip to print. The assigned department or the General Manager receives a notification.

### 5.4 Deployment Strategy

- **Test site (now):** the Render backend and static site with a Neon database. The frontend sends calls under /api to the backend through a rewrite rule. This site is for training and shall not hold real data.
- **Production:** one application server and one managed PostgreSQL database, with nightly backups copied to a second place, behind HTTPS.
- **Free-tier behaviour:** a free Render service sleeps after 15 minutes without requests and the first request after that takes about a minute. An uptime check every 10 minutes keeps it awake.
- **Configuration:** secrets are set as environment variables on the host: JWT\_SECRET, DATABASE\_URL, APP\_ADMIN\_PASSWORD, MAIL\_*, SMS\_*, TELEGRAM\_*, PUBLIC\_URL and BACKUP\_*.
- **Rollout:** five people are trained in week 1, then managers, then all users. Full use starts after two weeks of training.

## 6. Installation and Deployment Requirements

### 6.1 Server Requirements

- **Application server:** a Linux host or container platform with Java 21, at least 1 GB of memory (the 512 MB free tier is for testing only) and 2 CPU cores.
- **Database:** PostgreSQL with automatic backups and room for several years of cases and files.
- **Storage:** disk or object storage for uploaded files, kept outside the container so that a restart does not delete uploads.
- **Network:** a public HTTPS address with a valid certificate, and outbound access to the email server, the SMS gateway and api.telegram.org.

### 6.2 Client Requirements

- Any computer, tablet or phone with a current browser and a connection to the server.
- A printer for case slips at each desk that registers cases.

### 6.3 Go-live Checklist

- [ ] An SMS gateway is connected and tested with a real phone, and email sending is tested.
- [ ] A backup has run, a second copy is set, and a restore has been tested.
- [ ] Demo and test accounts are deleted and the administrator password is changed.
- [ ] Secrets are set on the host and the Telegram webhook is registered.
- [ ] The Amharic text is reviewed on every screen.
- [ ] Option lists (titles, issue types) and the 24 departments are filled in.
- [ ] Role manuals are given to the five first trainees.

## 7. User Documentation

- One manual for each role (Reception, Officer, Department, General Manager, Papas, Sub-city, Administrator), with screenshots and numbered steps, in Amharic and English.
- A short, non-technical Amharic presentation that explains the system and the rollout plan.
- In-app help text on complex forms, and a plain description under every field that could be confused.
- A tester guide listing each demo account, its role and the steps to repeat each reported problem.

## 8. Future Enhancements

- Offline work beyond case registration, such as appointments and case updates.
- An SMS gateway for every message type, with the provider chosen by the diocese.
- Keycloak single sign-on to replace the built-in login.
- A list of sub-city heads and a Telegram channel for bulk announcements.
- A “case resolved” message with its own switch in Settings.
- Role-permission editing for every page, with view, create, change and delete.
- Escalation of issues to the higher church bodies (Tekelay Betekirstian, Kidus Sinodos).
- Integration with the EOTC Parishioners Management System so that church members are shared.
- Separate SRS documents for the other modules of the application (HR, finance, charity).

## 9. Conclusion

The Church Case Desk gives the Addis Ababa Diocese one place where every case is received, routed, decided and closed, with the person kept informed by SMS or email at each step. It matches the diocese’s own structure of department, General Manager and Papas, its languages and its calendar, and keeps an audit trail that can be checked. Version 1 sets the foundation for sub-city offices to work in the same system, and for wider offline operation and integration across the EOTC.
