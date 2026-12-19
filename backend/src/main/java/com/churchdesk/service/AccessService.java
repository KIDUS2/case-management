package com.churchdesk.service;

import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import com.churchdesk.enums.Role;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CaseGrant;
import com.churchdesk.model.CaseIssue;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.repository.CaseGrantRepository;
import com.churchdesk.util.CaseAccess;

/**
 * Who may open a case. The admin and anyone with the "see all cases" privilege can open every case.
 * Everyone else only opens cases they registered, cases the admin added them to, and (department staff)
 * cases with an issue sent to their department.
 */
@Component
public class AccessService {
    private final CaseGrantRepository grants;
    private final com.churchdesk.repository.SubcityReferralRepository subRefs;
    public AccessService(CaseGrantRepository grants, com.churchdesk.repository.SubcityReferralRepository subRefs) { this.grants = grants; this.subRefs = subRefs; }

    public boolean seesEverything(AppUser u) { return u.getRole() == Role.ADMIN || u.getRole().isLeadership() || (u.isCanViewAll() && u.getRole() != Role.DEPARTMENT); }

    public boolean canView(ChurchCase c, AppUser u) {
        if (seesEverything(u)) return true;
        if (u.getUsername().equals(c.getCreatedBy())) return true;
        if (u.getRole() == Role.RECEPTION) return true; // the front desk meets everyone who arrives (changes are locked once a case leaves the desk)
        Long d = CaseAccess.departmentId(u);
        if (u.getRole() == Role.DEPARTMENT && d != null
                && c.getIssues().stream().anyMatch(i -> i.getDepartment() != null && d.equals(i.getDepartment().getId()))) return true;
        // a sub-city can open a case the diocese sent to it
        if (u.getRole() == Role.SUBCITY && u.getSubCity() != null && subRefs.existsByCaseIdAndSubCity(c.getId(), u.getSubCity())) return true;
        return grants.existsByCaseIdAndUserId(c.getId(), u.getId());
    }

    public void assertCanView(ChurchCase c, AppUser u) {
        if (!canView(c, u))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this case. Ask the administrator to add you to it.");
    }

    /** The same rule as canView, for lists and counts. */
    public Specification<ChurchCase> visibleTo(AppUser u) {
        if (seesEverything(u)) return (root, query, cb) -> cb.notEqual(root.get("reviewStatus"), com.churchdesk.enums.ReviewStatus.AT_SUBCITY);
        final Long uid = u.getId();
        final String username = u.getUsername();
        final Long dept = u.getRole() == Role.DEPARTMENT ? CaseAccess.departmentId(u) : null;
        return (root, query, cb) -> {
            Subquery<Long> granted = query.subquery(Long.class);
            Root<CaseGrant> g = granted.from(CaseGrant.class);
            granted.select(g.<Long>get("caseId")).where(cb.equal(g.get("userId"), uid));
            Predicate p = cb.or(cb.equal(root.get("createdBy"), username), root.get("id").in(granted));
            if (u.getRole() == Role.SUBCITY && u.getSubCity() != null) {
                Subquery<Long> sentTo = query.subquery(Long.class);
                Root<com.churchdesk.model.SubcityReferral> sr = sentTo.from(com.churchdesk.model.SubcityReferral.class);
                sentTo.select(sr.<Long>get("caseId")).where(cb.equal(sr.get("subCity"), u.getSubCity()));
                p = cb.or(p, root.get("id").in(sentTo));
            }
            if (dept != null) {
                Subquery<Long> sent = query.subquery(Long.class);
                Root<CaseIssue> i = sent.from(CaseIssue.class);
                sent.select(i.get("churchCase").<Long>get("id")).where(cb.equal(i.get("department").get("id"), dept));
                p = cb.or(p, root.get("id").in(sent));
            }
            return p;
        };
    }
}
