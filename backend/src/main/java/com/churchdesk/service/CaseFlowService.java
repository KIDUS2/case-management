package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import com.churchdesk.enums.CaseStatus;
import com.churchdesk.enums.EventType;
import com.churchdesk.enums.IssueStatus;
import com.churchdesk.enums.PartyRole;
import com.churchdesk.enums.ReviewStatus;
import com.churchdesk.enums.Role;
import com.churchdesk.model.Appointment;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CaseEvent;
import com.churchdesk.model.CaseIssue;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.model.Department;
import com.churchdesk.model.Person;
import com.churchdesk.repository.CaseEventRepository;
import com.churchdesk.repository.CaseIssueRepository;
import com.churchdesk.repository.ChurchCaseRepository;
import com.churchdesk.repository.DepartmentRepository;
import com.churchdesk.repository.UserRepository;
import com.churchdesk.util.CaseAccess;
import com.churchdesk.util.Times;

/** Everything that moves an issue forward: refer, resolve, court, acknowledge. Each step is recorded and the right people are notified. */
@Service
public class CaseFlowService {
    private final ChurchCaseRepository cases;
    private final CaseEventRepository events;
    private final DepartmentRepository departments;
    private final UserRepository users;
    private final NotificationService notifier;
    private final AccessService access;
    private final com.churchdesk.service.OptionService options;
    private final CaseIssueRepository issueRepo;
    private final AppointmentService appointments;
    private final SmsService sms;
    private final SettingService settings;
    private final TelegramService telegram;
    private final PermissionService perms;
    private final com.churchdesk.repository.CaseFileRepository caseFiles;

    public CaseFlowService(ChurchCaseRepository cases, CaseEventRepository events, DepartmentRepository departments,
                           UserRepository users, NotificationService notifier, AccessService access, CaseIssueRepository issueRepo, com.churchdesk.service.OptionService options,
                           AppointmentService appointments, SmsService sms, SettingService settings, TelegramService telegram, PermissionService perms, com.churchdesk.repository.CaseFileRepository caseFiles) {
        this.caseFiles = caseFiles; this.perms = perms; this.telegram = telegram; this.appointments = appointments; this.sms = sms; this.settings = settings;
        this.options = options; this.issueRepo = issueRepo; this.cases = cases; this.events = events; this.departments = departments; this.users = users; this.notifier = notifier; this.access = access;
    }

    // ---- used while registering a new case ----

    public void recordCreated(ChurchCase c, AppUser actor) {
        events.save(new CaseEvent(c.getId(), null, EventType.CREATED, "Case registered", actor.getUsername()));
    }

    /**
     * The reception desk sends an issue to a department directly only while that is switched on in Settings.
     * When it is off, the issue goes to Sera Askiyajie, who chooses the department.
     */
    /** Issues registered without a department go straight to Sera Askiyajie while she decides every case. */
    public void handToSera(ChurchCase c, List<CaseIssue> issues, AppUser actor) {
        Role r = actor.getRole();
        if (!seraFinal() || !(r == Role.RECEPTION || r == Role.OFFICER || r == Role.ADMIN)) return;
        boolean any = false;
        for (CaseIssue i : issues) {
            if (i.getDepartment() != null || i.getStatus() != IssueStatus.NEW || i.getHandlerLevel() > 0) continue;
            i.setHandlerLevel(1); i.setReferredAt(Instant.now());
            events.save(new CaseEvent(c.getId(), i.getId(), EventType.ESCALATED, label(i.getCategory()) + " issue sent to Sera Askiyajie, who will choose the department.", actor.getUsername()));
            any = true;
        }
        if (!any) return;
        notifier.send(new ArrayList<>(users.findByRoleAndActiveTrue(Role.SERA_ASKIYAJIE)), "ESCALATED", "Choose a department · case " + code(c),
                complainant(c) + " — new case", c.getId(), c.getCode(), actor.getUsername());
        refreshStatus(c);
    }

    private boolean seraFinal() { return !"false".equals(settings.get(com.churchdesk.controller.RoutingController.SERA_FINAL, "true")); }

    public void sendOnwards(ChurchCase c, CaseIssue i, Department d, LocalDate returnOn, String note, AppUser actor) {
        boolean direct = !"false".equals(settings.get(com.churchdesk.controller.RoutingController.KEY, "true"));
        Role r = actor.getRole();
        boolean deskRole = r == Role.RECEPTION || r == Role.OFFICER || r == Role.ADMIN;
        boolean toSera = seraFinal() ? deskRole : (!direct && r == Role.RECEPTION);
        if (!toSera) { applyReferral(c, i, d, returnOn, note, actor); return; }
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        i.setDepartment(null);
        i.setStatus(IssueStatus.NEW);
        i.setReferredAt(Instant.now());
        i.setHandlerLevel(1); i.setHeld(false); i.setHoldReason(null); i.setHeldAt(null);
        String msg = label(i.getCategory()) + " issue sent to Sera Askiyajie, who will choose the department. " + (actor.getRole() == Role.RECEPTION ? "Reception" : "The desk") + " suggested " + d.getName()
                + (note != null && !note.isBlank() ? ". " + note.trim() : "");
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.ESCALATED, msg, actor.getUsername()));
        List<AppUser> to = new ArrayList<>(users.findByRoleAndActiveTrue(Role.SERA_ASKIYAJIE));
        notifier.send(to, "ESCALATED", "Choose a department · case " + code(c), label(i.getCategory()) + " · " + complainant(c) + " — suggested " + d.getName(),
                c.getId(), c.getCode(), actor.getUsername());
        refreshStatus(c);
    }

    /** Sends one issue to a department. The caller has already saved the case. */
    public void applyReferral(ChurchCase c, CaseIssue i, Department d, LocalDate returnOn, String note, AppUser actor) {
        if (!d.isActive()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, d.getName() + " is not active right now");
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        if (returnOn != null && returnOn.isBefore(Times.today()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The return date cannot be in the past");
        LocalDate previous = i.getReturnOn();
        i.setDepartment(d);
        i.setStatus(IssueStatus.REFERRED);
        i.setReferredAt(Instant.now());
        i.setReturnOn(returnOn);
        // an appointment takes one of the day's limited spots; a new date frees the old one
        if (previous != null && !previous.equals(returnOn)
                && c.getIssues().stream().noneMatch(o -> o != i && o.getStatus() != IssueStatus.RESOLVED && previous.equals(o.getReturnOn())))
            appointments.cancelDay(c.getId(), previous);
        if (returnOn != null) {
            Appointment ap = appointments.book(c.getId(), returnOn, actor.getUsername());
            events.save(new CaseEvent(c.getId(), i.getId(), EventType.APPOINTMENT,
                    "Appointment on " + returnOn + ", spot " + ap.getSpotNo(), actor.getUsername()));
        }
        warnIfOverSpots(c, i, d, returnOn);
        i.setEscalationLevel(0); i.setEscalatedAt(null);
        // while Sera Askiyajie decides every case, an issue she sends to a department stays hers: the department prepares it, she closes it
        i.setHandlerLevel(seraFinal() && (actor.getRole() == Role.SERA_ASKIYAJIE || actor.getRole() == Role.PAPAS) ? 1 : 0);
        i.setHeld(false); i.setHoldReason(null); i.setHeldAt(null);
        i.setResolvedAt(null); i.setResolvedBy(null); i.setResolutionNote(null);

        StringBuilder msg = new StringBuilder(label(i.getCategory())).append(" issue sent to ").append(d.getName());
        if (returnOn != null) msg.append(". Person asked to come back on ").append(returnOn);
        if (note != null && !note.isBlank()) msg.append(". ").append(note.trim());
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.REFERRED, msg.toString(), actor.getUsername()));

        notifier.send(users.findByDepartmentIdAndActiveTrue(d.getId()), "REFERRED",
                "New " + label(i.getCategory()) + " issue for " + d.getName(),
                "Case " + code(c) + " · " + complainant(c) + (note == null || note.isBlank() ? "" : " — " + note.trim()),
                c.getId(), c.getCode(), actor.getUsername());
        refreshStatus(c);
    }

    /** A department's spots are a guide, not a wall: the referral goes through and only the administrator is told. */
    private void warnIfOverSpots(ChurchCase c, CaseIssue i, Department d, LocalDate day) {
        Integer cap = d.dailySpots();
        if (day == null || cap == null || cap <= 0) return;
        long booked = issueRepo.countBookedFor(d.getId(), day, IssueStatus.RESOLVED, i.getId() == null ? -1L : i.getId());
        if (booked + 1 <= cap) return;
        notifier.send(users.findByRoleAndActiveTrue(Role.ADMIN), "OVER_SPOTS",
                "" + d.getName() + " is over its spots on " + day,
                (booked + 1) + " people for " + cap + " spots (morning " + (d.getMorningSpots() == null ? "-" : d.getMorningSpots()) + ", afternoon " + (d.getAfternoonSpots() == null ? "-" : d.getAfternoonSpots()) + "). Case " + code(c) + " was still booked.",
                c.getId(), c.getCode(), null);
    }

    /** Tells the administrator and the officers that a sub-city sent a case and it is waiting for them. */
    public void notifySubmitted(ChurchCase c, AppUser actor) {
        events.save(new CaseEvent(c.getId(), null, EventType.NOTE, "Submitted by the " + actor.getSubCity() + " sub-city for review", actor.getUsername()));
        // sub-city news goes on its own channel, addressed to the administrator
        notifier.sendFromSubCity(users.findByRoleAndActiveTrue(Role.ADMIN), "SUBMITTED", actor.getSubCity(), "" + actor.getSubCity() + " sent a new case",
                "Case " + code(c) + " · " + complainant(c) + " is waiting for your review", c.getId(), c.getCode(), actor.getUsername());
    }

    /** The sub-city that handles a case: the sub-city of the account that registered it. */
    private String subCityOf(ChurchCase c) {
        return users.findByUsername(c.getCreatedBy()).map(AppUser::getSubCity).orElse(null);
    }

    /** A case handled in a sub-city goes only to that sub-city's departments; a diocese case only to the diocese's. */
    private void assertDepartmentFits(ChurchCase c, Department d) {
        boolean atSub = c.getReviewStatus() == ReviewStatus.AT_SUBCITY;
        String sub = atSub ? subCityOf(c) : null;
        if (atSub ? (sub == null || !sub.equalsIgnoreCase(d.getSubCity())) : d.getSubCity() != null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, atSub
                    ? "Choose one of your sub-city's departments for this case."
                    : d.getName() + " belongs to a sub-city. Choose a diocese department.");
    }

    /** The sub-city office sends a case it was handling up to the diocese for review. */
    @Transactional
    public void sendToDiocese(Long caseId, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        if (actor.getRole() != Role.SUBCITY) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the sub-city office sends a case to the diocese");
        if (c.getReviewStatus() != ReviewStatus.AT_SUBCITY) throw new ResponseStatusException(HttpStatus.CONFLICT, "This case is not being handled in the sub-city");
        // issues still waiting with a sub-city department come back to the desk, so the diocese decides where they go
        for (CaseIssue i : c.getIssues()) {
            if (i.getStatus() == IssueStatus.REFERRED && i.getDepartment() != null && i.getDepartment().getSubCity() != null) {
                i.setDepartment(null); i.setStatus(IssueStatus.NEW); i.setReferredAt(null); i.setReturnOn(null);
                i.setHeld(false); i.setHoldReason(null); i.setHeldAt(null);
            }
        }
        refreshStatus(c);
        c.setReviewStatus(ReviewStatus.PENDING);
        events.save(new CaseEvent(c.getId(), null, EventType.NOTE, "Sent to the diocese by the " + actor.getSubCity() + " sub-city for review", actor.getUsername()));
        notifySubmitted(c, actor);
    }

    /** An officer or the administrator accepts a submitted case, or returns it to the sub-city with a reason. */
    @Transactional
    public void review(Long caseId, boolean accept, String note, AppUser actor) {
        if (!actor.getRole().isDiocese())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the diocese (administrator, officer, Sera Askiyajie or Papas) can review a submitted case");
        ChurchCase c = load(caseId);
        if (c.getReviewStatus() != ReviewStatus.PENDING) throw new ResponseStatusException(HttpStatus.CONFLICT, "This case is not waiting for review");
        String reason = blankToNull(note);
        if (!accept && reason == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write why the case is returned, so the sub-city knows what to fix");
        c.setReviewStatus(accept ? ReviewStatus.ACCEPTED : ReviewStatus.RETURNED);
        c.setReviewNote(reason);
        c.setReviewedBy(actor.getUsername());
        c.setReviewedAt(Instant.now());
        events.save(new CaseEvent(c.getId(), null, EventType.NOTE,
                (accept ? "Accepted by " : "Returned to the sub-city by ") + actor.getFullName() + (reason == null ? "" : ". " + reason), actor.getUsername()));
        users.findByUsername(c.getCreatedBy()).ifPresent(u -> notifier.send(List.of(u), accept ? "ACCEPTED" : "RETURNED",
                accept ? "Case " + code(c) + " accepted" : "Case " + code(c) + " returned",
                accept ? "The diocese accepted your case · " + complainant(c) : "Reason: " + reason, c.getId(), c.getCode(), actor.getUsername()));
    }

    /** A sub-city office works on a case only while the case is still handled in the sub-city. */
    private static void assertSubCityOwns(ChurchCase c, AppUser actor) {
        if (actor.getRole() == Role.SUBCITY && c.getReviewStatus() != ReviewStatus.AT_SUBCITY)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This case is with the diocese now. The sub-city can no longer change it.");
    }

    /** Nothing moves on a case the diocese has not accepted yet. */
    private static void assertReviewed(ChurchCase c) {
        if (c.getReviewStatus() != ReviewStatus.ACCEPTED && c.getReviewStatus() != ReviewStatus.AT_SUBCITY)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Accept this case first. It was submitted by a sub-city and has not been reviewed.");
    }

    // ---- steps on an existing case ----

    @Transactional
    public void refer(Long caseId, Long issueId, Long departmentId, LocalDate returnOn, String note, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertSubCityOwns(c, actor);
        assertReviewed(c);
        CaseIssue i = issue(c, issueId);
        Department d = departments.findById(departmentId).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Department not found"));
        assertDepartmentFits(c, d);
        sendOnwards(c, i, d, returnOn, note, actor);
        // the person already has the case number from registration: now they are told only the appointment day
        if (returnOn != null && i.getDepartment() != null) {
            try {
                sms.sendNotice(c, actor.getUsername(), null, new SmsService.Notice("የቀጠሮ ቀን", "Appointment day",
                        "ለጉዳይ ቁጥር {code} ቀጠሮዎ {date} ነው። እባክዎ በዚያ ቀን ይምጡ።", "Your appointment for case {code} is on {date}. Please come on that day.", returnOn));
            } catch (Exception ignored) { /* a message that cannot be sent never stops the referral */ }
        }
    }

    @Transactional
    public void resolve(Long caseId, Long issueId, String note, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertReviewed(c);
        CaseIssue i = issue(c, issueId);
        boolean atSub = c.getReviewStatus() == com.churchdesk.enums.ReviewStatus.AT_SUBCITY;
        boolean deskOrDept = actor.getRole() == Role.DEPARTMENT || actor.getRole() == Role.OFFICER;
        // the administrator can allow a department to finish an issue that was sent to it, even one Sera Askiyajie sent
        Long myDept = CaseAccess.departmentId(actor);
        boolean allowedDept = actor.getRole() == Role.DEPARTMENT && !atSub && myDept != null && i.getDepartment() != null
                && myDept.equals(i.getDepartment().getId()) && i.getStatus() == IssueStatus.REFERRED && perms.canResolve(Role.DEPARTMENT);
        if (!allowedDept && !CaseAccess.canResolve(actor, i))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the department that received this issue (or an officer) can resolve it");
        if (!atSub && deskOrDept && !perms.canResolve(actor.getRole()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not allowed to finish cases. Send the result to Sera Askiyajie, who gives the decision.");
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        // a department finishes an issue only with proof: at least one document must be attached to this issue
        if (actor.getRole() == Role.DEPARTMENT && caseFiles.countByCaseIdAndIssueId(c.getId(), i.getId()) == 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attach the paper or proof of the finished work to this issue first. A department cannot finish an issue without a document.");
        // departments serve in order; only the administrator or an officer may jump the queue (or mark an issue urgent)
        if (actor.getRole() == Role.DEPARTMENT && i.getDepartment() != null && i.getStatus() == IssueStatus.REFERRED && !i.isHeld()) {
            long ahead = issueRepo.countAhead(i.getDepartment().getId(), IssueStatus.REFERRED, i.getId(), i.getPriority(), i.getWeight(), i.getReferredAt());
            if (ahead > 0) {
                String codes = String.join(", ", issueRepo.codesAhead(i.getDepartment().getId(), IssueStatus.REFERRED, i.getId(), i.getPriority(), i.getWeight(), i.getReferredAt(),
                        org.springframework.data.domain.PageRequest.of(0, 5)).stream().map(com.churchdesk.util.EthCal::code).distinct().toList());
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Serve the cases in order. " + (ahead == 1 ? "Finish case " + codes + " first." : "Finish these cases first: " + codes + (ahead > 5 ? " and " + (ahead - 5) + " more." : "."))
                        + " If this one cannot wait, ask the administrator, Sera Askiyajie or Papas to mark it urgent.");
            }
        }
        i.setStatus(IssueStatus.RESOLVED);
        i.setResolvedAt(Instant.now());
        i.setResolvedBy(actor.getUsername());
        i.setResolutionNote(blankToNull(note));
        i.setReturnOn(null);
        i.setHeld(false); i.setHoldReason(null); i.setHeldAt(null);
        refreshStatus(c);

        String by = i.getHandlerLevel() >= 1 || i.getDepartment() == null ? actor.getFullName() + roleLabel(actor.getRole()) : i.getDepartment().getName();
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.RESOLVED,
                label(i.getCategory()) + " issue resolved by " + by + (i.getResolutionNote() == null ? "" : ". " + i.getResolutionNote()), actor.getUsername()));

        boolean whole = c.getStatus() == CaseStatus.RESOLVED;
        if (whole) {
            // the person is told that the case is finished, in their own language, by the channel set in Settings
            try {
                sms.sendNotice(c, actor.getUsername(), null, new SmsService.Notice("ጉዳይዎ ተፈትቷል", "Your case is resolved",
                        "ጉዳይዎ (ቁጥር {code}) ተጠናቋል። ውጤቱን በጉዳይ ቁጥርዎ መመልከት ይችላሉ።", "Your case {code} has been resolved. You can check the outcome with your case number.", null));
            } catch (Exception ignored) { /* a message that cannot be sent never stops the decision */ }
        }
        List<AppUser> who = new ArrayList<>(users.findByRoleAndActiveTrue(Role.ADMIN));
        users.findByUsername(c.getCreatedBy()).ifPresent(who::add);
        // a decision given higher up is told to the department that passed it up, and to Sera Askiyajie when Papas decided
        if (i.getHandlerLevel() >= 1) {
            if (i.getDepartment() != null) who.addAll(users.findByDepartmentIdAndActiveTrue(i.getDepartment().getId()));
            if (i.getHandlerLevel() >= 2) who.addAll(users.findByRoleAndActiveTrue(Role.SERA_ASKIYAJIE));
        }
        // a department that finishes an issue Sera Askiyajie sent to it tells her, so she does not wait for it
        if (actor.getRole() == Role.DEPARTMENT && i.getHandlerLevel() >= 1) who.addAll(users.findByRoleAndActiveTrue(Role.SERA_ASKIYAJIE));
        who.removeIf(w -> w.getUsername().equals(actor.getUsername()));
        { var seen = new java.util.HashSet<Long>(); who.removeIf(w -> !seen.add(w.getId())); }
        notifier.send(who, "RESOLVED",
                whole ? "Case " + code(c) + " fully resolved" : label(i.getCategory()) + " issue resolved by " + by,
                "Case " + code(c) + " · " + complainant(c) + (i.getResolutionNote() == null ? "" : " — " + i.getResolutionNote()),
                c.getId(), c.getCode(), actor.getUsername());
    }

    private static String roleLabel(Role r) {
        return switch (r) { case PAPAS -> " (Papas, final decision)"; case SERA_ASKIYAJIE -> " (Sera Askiyajie)"; default -> ""; };
    }

    /**
     * Sets an issue aside because it needs time (documents, a witness, a meeting). The issues behind it are no
     * longer blocked; it keeps its place and comes back when it is put back in the line.
     */
    @Transactional
    public void hold(Long caseId, Long issueId, boolean hold, String reason, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertReviewed(c);
        CaseIssue i = issue(c, issueId);
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        if (!CaseAccess.canResolve(actor, i))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the department handling this issue, or the diocese, can set it aside");
        if (i.isHeld() == hold) return;
        String why = blankToNull(reason);
        if (hold && why == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write what it is waiting for");
        i.setHeld(hold);
        i.setHoldReason(hold ? why : null);
        i.setHeldAt(hold ? Instant.now() : null);
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.HOLD,
                hold ? label(i.getCategory()) + " issue set aside. Waiting for: " + why : label(i.getCategory()) + " issue is back in the line", actor.getUsername()));
    }

    /**
     * Passes an issue up: department -> Sera Askiyajie -> Papas. Each level can see everything below it and can give
     * the decision; Papas gives the final one.
     */
    @Transactional
    public void escalate(Long caseId, Long issueId, String reason, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertReviewed(c);
        CaseIssue i = issue(c, issueId);
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        if (c.getReviewStatus() == com.churchdesk.enums.ReviewStatus.AT_SUBCITY)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This case is still with the sub-city. The sub-city office sends it to the diocese when it needs the diocese.");
        if (seraFinal())
            throw new ResponseStatusException(HttpStatus.CONFLICT, actor.getRole() == Role.DEPARTMENT
                    ? "Please tell Sera Askiyajie directly. She decides every case for now."
                    : "Sera Askiyajie gives the final decision for now. Passing an issue to Papas is not switched on.");
        String why = blankToNull(reason);
        if (why == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write why this needs a higher decision");
        int from = i.getHandlerLevel();
        Role role = actor.getRole();
        int to;
        if (role == Role.PAPAS) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Papas gives the final decision. It cannot go higher.");
        else if (role == Role.SERA_ASKIYAJIE) to = 2;
        else if (role == Role.ADMIN || role == Role.OFFICER || role == Role.RECEPTION) to = Math.min(from + 1, 2);
        else if (role == Role.DEPARTMENT && CaseAccess.canResolve(actor, i)) to = 1;
        else throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot pass this issue up");
        if (to <= from) throw new ResponseStatusException(HttpStatus.CONFLICT, "This issue is already with " + (from == 1 ? "Sera Askiyajie" : "Papas"));
        i.setHandlerLevel(to);
        i.setHeld(false); i.setHoldReason(null); i.setHeldAt(null);
        String who = to == 1 ? "Sera Askiyajie" : "Papas";
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.ESCALATED, label(i.getCategory()) + " issue passed up to " + who + ". " + why, actor.getUsername()));
        List<AppUser> to_ = new ArrayList<>(users.findByRoleAndActiveTrue(to == 1 ? Role.SERA_ASKIYAJIE : Role.PAPAS));
        to_.addAll(users.findByRoleAndActiveTrue(Role.ADMIN));
        notifier.send(to_, "ESCALATED", "Needs " + (to == 1 ? "your attention" : "your final decision") + " · case " + code(c),
                label(i.getCategory()) + " · " + complainant(c) + " — " + why, c.getId(), c.getCode(), actor.getUsername());
    }

    /**
     * While Sera Askiyajie decides every case, the department that received an issue does the work and then sends its result to her.
     * The result is written on the case, and Sera Askiyajie is told that the work is ready for her decision.
     */
    @Transactional
    public void submitWork(Long caseId, Long issueId, String result, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertReviewed(c);
        CaseIssue i = issue(c, issueId);
        Long d = com.churchdesk.util.CaseAccess.departmentId(actor);
        if (actor.getRole() != Role.DEPARTMENT || d == null || i.getDepartment() == null || !d.equals(i.getDepartment().getId()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the department that received this issue can send its result");
        if (i.getStatus() != IssueStatus.REFERRED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This issue is not waiting in a department");
        String text = blankToNull(result);
        if (text == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write what the department did or found");
        i.setHandlerLevel(Math.max(i.getHandlerLevel(), 1));
        i.setHeld(false); i.setHoldReason(null); i.setHeldAt(null);
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.ESCALATED,
                label(i.getCategory()) + " issue: " + i.getDepartment().getName() + " sent its result to Sera Askiyajie. " + text, actor.getUsername()));
        List<AppUser> to = new ArrayList<>(users.findByRoleAndActiveTrue(Role.SERA_ASKIYAJIE));
        to.addAll(users.findByRoleAndActiveTrue(Role.ADMIN));
        notifier.send(to, "ESCALATED", "Work ready for your decision · case " + code(c),
                label(i.getCategory()) + " · " + i.getDepartment().getName() + " — " + text, c.getId(), c.getCode(), actor.getUsername());
    }

    /** Sera Askiyajie or Papas opens a finished issue again (for example when it was finished by mistake). It goes back to its department, or to the desk when it had none. */
    @Transactional
    public void reopen(Long caseId, Long issueId, String reason, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        CaseIssue i = issue(c, issueId);
        if (actor.getRole() != Role.SERA_ASKIYAJIE && actor.getRole() != Role.PAPAS)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only Sera Askiyajie or Papas can open a finished issue again");
        if (i.getStatus() != IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This issue is not finished");
        String why = blankToNull(reason);
        if (why == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write why it is opened again");
        Department d = i.getDepartment();
        i.setStatus(d != null ? IssueStatus.REFERRED : IssueStatus.NEW);
        i.setReferredAt(Instant.now());
        i.setResolvedAt(null); i.setResolvedBy(null); i.setResolutionNote(null);
        i.setHeld(false); i.setHoldReason(null); i.setHeldAt(null);
        i.setHandlerLevel(Math.max(1, i.getHandlerLevel()));
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.REFERRED,
                label(i.getCategory()) + " issue opened again by " + actor.getFullName() + roleLabel(actor.getRole()) + ". " + why, actor.getUsername()));
        List<AppUser> to = new ArrayList<AppUser>(d != null ? users.findByDepartmentIdAndActiveTrue(d.getId()) : List.<AppUser>of());
        users.findByUsername(c.getCreatedBy()).ifPresent(to::add);
        to.removeIf(w -> w.getUsername().equals(actor.getUsername()));
        { var seen = new java.util.HashSet<Long>(); to.removeIf(w -> !seen.add(w.getId())); }
        notifier.send(to, "REFERRED", label(i.getCategory()) + " issue opened again · case " + code(c), "Case " + code(c) + " — " + why, c.getId(), c.getCode(), actor.getUsername());
        refreshStatus(c);
    }

    /** A department passes the issue on to another department, with a note (documents are attached to the case first). The issue keeps its handler level. */
    @Transactional
    public void forwardWork(Long caseId, Long issueId, Long departmentId, String note, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertReviewed(c);
        CaseIssue i = issue(c, issueId);
        Long mine = com.churchdesk.util.CaseAccess.departmentId(actor);
        if (actor.getRole() != Role.DEPARTMENT || mine == null || i.getDepartment() == null || !mine.equals(i.getDepartment().getId()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the department that received this issue can pass it on");
        if (!perms.can(Role.DEPARTMENT, PermissionService.FORWARD, true))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your department is not allowed to send issues to another department. Send the result to Sera Askiyajie.");
        if (i.getStatus() != IssueStatus.REFERRED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This issue is not waiting in a department");
        if (i.getHandlerLevel() > 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sera Askiyajie sent this issue, so it cannot be passed to another department. Send the result to Sera Askiyajie.");
        String text = blankToNull(note);
        if (text == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write why it goes to the other department and what was done so far");
        if (mine.equals(departmentId)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a different department");
        Department d = departments.findById(departmentId).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Department not found"));
        assertDepartmentFits(c, d);
        String from = i.getDepartment().getName();
        int level = i.getHandlerLevel();
        applyReferral(c, i, d, null, "Passed on by " + from + ". " + text, actor);
        i.setHandlerLevel(level);
    }

    /** A sub-city solved the case itself: every issue is closed with its solution and the diocese is shown it. */
    @Transactional
    public void resolveLocally(ChurchCase c, String solution, AppUser actor) {
        c.setSubCitySolved(true);
        for (CaseIssue i : c.getIssues()) {
            if (i.getStatus() == IssueStatus.RESOLVED) continue;
            i.setStatus(IssueStatus.RESOLVED);
            i.setResolvedAt(Instant.now());
            i.setResolvedBy(actor.getUsername());
            i.setResolutionNote(solution);
        }
        refreshStatus(c);
        events.save(new CaseEvent(c.getId(), null, EventType.RESOLVED,
                "Solved by the " + actor.getSubCity() + " sub-city and shared with the diocese. " + solution, actor.getUsername()));
        notifier.sendFromSubCity(users.findByRoleAndActiveTrue(Role.ADMIN), "SUBCITY_SOLVED", actor.getSubCity(), "" + actor.getSubCity() + " solved a case",
                "Case " + code(c) + " · " + complainant(c) + " — " + solution, c.getId(), c.getCode(), actor.getUsername());
    }

    /** How a person is named in an alert: by office, not just "the administrator". */
    private static String whoIs(AppUser a) {
        return switch (a.getRole()) { case SERA_ASKIYAJIE -> "Sera Askiyajie"; case PAPAS -> "Papas"; default -> "the administrator"; };
    }
    /** The same, at the start of a sentence. */
    private static String whoIsAtStart(AppUser a) { String w = whoIs(a); return Character.toUpperCase(w.charAt(0)) + w.substring(1); }

    /** Only the administrator, Sera Askiyajie and Papas decide what jumps the queue. */
    @Transactional
    public void setUrgent(Long caseId, Long issueId, boolean urgent, AppUser actor) {
        if (!actor.getRole().hasFullAccess()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the administrator, Sera Askiyajie or Papas can mark an issue urgent");
        ChurchCase c = load(caseId);
        CaseIssue i = issue(c, issueId);
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        if (i.isUrgent() == urgent) return;
        i.setPriority(urgent ? "URGENT" : "NORMAL");
        i.setUrgentBy(urgent ? actor.getUsername() : null);
        i.setUrgentAt(urgent ? Instant.now() : null);
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.NOTE,
                urgent ? "Marked URGENT by " + whoIs(actor) + ": served before the others" : "No longer urgent: served in order", actor.getUsername()));
        if (urgent && i.getDepartment() != null)
            notifier.send(users.findByDepartmentIdAndActiveTrue(i.getDepartment().getId()), "URGENT", "Urgent · case " + code(c),
                    whoIsAtStart(actor) + " marked this " + label(i.getCategory()) + " issue urgent. Serve it first.", c.getId(), c.getCode(), actor.getUsername());
    }

    /** Only the administrator decides how much time an issue takes; heavier issues are served first. */
    @Transactional
    public void setWeight(Long caseId, Long issueId, int weight, AppUser actor) {
        if (!actor.getRole().hasFullAccess()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the administrator, Sera Askiyajie or Papas can change the weight of an issue");
        if (weight < WeightService.MIN || weight > WeightService.MAX) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The weight must be between " + WeightService.MIN + " and " + WeightService.MAX);
        ChurchCase c = load(caseId);
        CaseIssue i = issue(c, issueId);
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        if (i.getWeight() == weight) return;
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.NOTE, "Weight changed from " + i.getWeight() + " to " + weight + " by " + whoIs(actor), actor.getUsername()));
        i.setWeight(weight);
    }

    @Transactional
    public void court(Long caseId, Long issueId, String note, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertReviewed(c);
        CaseIssue i = issue(c, issueId);
        if (i.getStatus() == IssueStatus.RESOLVED) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That issue is already resolved");
        i.setStatus(IssueStatus.COURT);
        i.setCourtAt(Instant.now());
        i.setCourtAckAt(null); i.setCourtAckBy(null);
        refreshStatus(c);
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.COURT,
                label(i.getCategory()) + " issue taken to court" + (blankToNull(note) == null ? "" : ". " + note.trim()), actor.getUsername()));
        // everyone who can acknowledge it is told: the administrator, Sera Askiyajie and Papas
        notifier.send(courtAcknowledgers(), "COURT", "Case " + code(c) + " is in court",
                "Needs acknowledgment by the administrator, Sera Askiyajie or Papas · " + complainant(c), c.getId(), c.getCode(), actor.getUsername());
    }

    private List<AppUser> courtAcknowledgers() {
        List<AppUser> who = new ArrayList<>(users.findByRoleAndActiveTrue(Role.ADMIN));
        who.addAll(users.findByRoleAndActiveTrue(Role.SERA_ASKIYAJIE));
        who.addAll(users.findByRoleAndActiveTrue(Role.PAPAS));
        return who;
    }

    /** The administrator, Sera Askiyajie or Papas confirms they know about a court case. */
    @Transactional
    public void acknowledgeCourt(Long caseId, Long issueId, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        CaseIssue i = issue(c, issueId);
        if (i.getCourtAt() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This issue has not gone to court");
        if (i.getCourtAckAt() != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Already acknowledged");
        i.setCourtAckAt(Instant.now());
        i.setCourtAckBy(actor.getUsername());
        events.save(new CaseEvent(c.getId(), i.getId(), EventType.COURT_ACK, "Court case acknowledged by " + actor.getFullName(), actor.getUsername()));
        notifier.closeCourtAlerts(c.getId());
        // the person who registered it and the others who could acknowledge it are told it is done
        List<AppUser> who = courtAcknowledgers();
        users.findByUsername(c.getCreatedBy()).ifPresent(who::add);
        notifier.send(who, "COURT", "Court case " + code(c) + " acknowledged",
                "Acknowledged by " + actor.getFullName(), c.getId(), c.getCode(), actor.getUsername());
    }

    /** The person came back to the door: they are no longer "expected". */
    @Transactional
    public void arrived(Long caseId, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertSubCityOwns(c, actor);
        for (CaseIssue i : c.getIssues()) if (i.getStatus() != IssueStatus.RESOLVED) i.setReturnOn(null);
        appointments.markArrived(c.getId());
        events.save(new CaseEvent(c.getId(), null, EventType.ARRIVED, "Person came back to the door", actor.getUsername()));
    }

    @Transactional
    public void addNote(Long caseId, String text, AppUser actor) {
        if (text == null || text.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write a note");
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        access.assertCanView(c, actor);
        events.save(new CaseEvent(c.getId(), null, EventType.NOTE, text.trim(), actor.getUsername()));
    }

    @Transactional
    public void setLetter(Long caseId, boolean issued, AppUser actor) {
        ChurchCase c = load(caseId);
        access.assertCanView(c, actor);
        assertSubCityOwns(c, actor);
        if (c.isLetterIssued() == issued) return;
        c.setLetterIssued(issued);
        events.save(new CaseEvent(c.getId(), null, EventType.LETTER, issued ? "Letter issued" : "Letter marked as not issued", actor.getUsername()));
    }

    // ---- helpers ----

    /** A case is resolved only when every issue is; otherwise it shows its most urgent state. */
    public void refreshStatus(ChurchCase c) {
        List<CaseIssue> list = c.getIssues();
        CaseStatus s;
        if (!list.isEmpty() && list.stream().allMatch(i -> i.getStatus() == IssueStatus.RESOLVED)) s = CaseStatus.RESOLVED;
        else if (list.stream().anyMatch(i -> i.getStatus() == IssueStatus.COURT)) s = CaseStatus.COURT;
        else if (list.stream().anyMatch(i -> i.getStatus() == IssueStatus.REFERRED)) s = CaseStatus.REFERRED;
        else s = CaseStatus.OPEN;
        CaseStatus before = c.getStatus();
        c.setStatus(s);
        if (before != null && before != s) telegram.notifyStatus(c);
    }

    private ChurchCase load(Long id) {
        return cases.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
    }

    private CaseIssue issue(ChurchCase c, Long issueId) {
        return c.getIssues().stream().filter(i -> i.getId().equals(issueId)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Issue not found"));
    }

    private static String complainant(ChurchCase c) {
        return c.getParties().stream().filter(p -> p.getRole() == PartyRole.COMPLAINANT).findFirst()
                .map(p -> p.getPerson().getFullName()).orElse("");
    }

    private static String code(ChurchCase c) { return c.getCode().length() == 6 ? c.getCode().substring(0, 3) + "-" + c.getCode().substring(3) : c.getCode(); }

    private String label(String k) { return options.issueTypeLabel(k); }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
