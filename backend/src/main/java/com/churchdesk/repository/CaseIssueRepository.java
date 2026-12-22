package com.churchdesk.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import com.churchdesk.enums.IssueStatus;
import com.churchdesk.model.CaseIssue;

public interface CaseIssueRepository extends JpaRepository<CaseIssue, Long> {
    /** How many open issues a department already has for a given day (the one being referred is left out). */
    @Query("select count(i) from CaseIssue i where i.department.id = :did and i.returnOn = :day and i.status <> :resolved and i.id <> :id")
    long countBookedFor(@Param("did") Long departmentId, @Param("day") LocalDate day, @Param("resolved") IssueStatus resolved, @Param("id") Long id);

    /** People expected back at the door on or before the given day (overdue ones included). */
    @Query("select i from CaseIssue i join fetch i.churchCase c where i.returnOn is not null and i.returnOn <= :until and i.status <> :resolved order by i.returnOn, c.id")
    List<CaseIssue> findExpected(@Param("until") LocalDate until, @Param("resolved") IssueStatus resolved);

    @Query("select i from CaseIssue i where i.department.id = :did and i.status in :statuses and coalesce(i.resolvedAt, i.referredAt) >= :from and coalesce(i.resolvedAt, i.referredAt) < :to order by i.referredAt desc, i.id desc")
    Page<CaseIssue> findForDepartment(@Param("did") Long departmentId, @Param("statuses") Collection<IssueStatus> statuses, @Param("from") java.time.Instant from, @Param("to") java.time.Instant to, Pageable pageable);

    /** What a department still has to do, in the order it must be served: urgent first, then the heavier (more time-consuming) ones, then first come first served. */
    @Query("select i from CaseIssue i where i.department.id = :did and i.status in :statuses and i.referredAt >= :from and i.referredAt < :to order by case when i.held = true then 1 else 0 end, case when i.priority = 'URGENT' then 0 else 1 end, i.weight desc, i.referredAt asc, i.id asc")
    Page<CaseIssue> findQueueForDepartment(@Param("did") Long departmentId, @Param("statuses") Collection<IssueStatus> statuses, @Param("from") java.time.Instant from, @Param("to") java.time.Instant to, Pageable pageable);

    /** The case codes of the referred issues of the same department that must be served before this one, first in line first. */
    @Query("select c.code from CaseIssue i join i.churchCase c where i.department.id = :did and i.status = :ref and i.id <> :id and "
            + "i.held = false and ((:mine = 'NORMAL' and i.priority = 'URGENT') or (i.priority = :mine and (i.weight > :w or (i.weight = :w and (i.referredAt < :at or (i.referredAt = :at and i.id < :id)))))) "
            + "order by case when i.priority = 'URGENT' then 0 else 1 end, i.weight desc, i.referredAt asc, i.id asc")
    List<String> codesAhead(@Param("did") Long departmentId, @Param("ref") IssueStatus referred, @Param("id") Long id,
                            @Param("mine") String priority, @Param("w") int weight, @Param("at") java.time.Instant referredAt, Pageable pageable);

    /** How many referred issues of the same department must be served before this one. */
    @Query("select count(i) from CaseIssue i where i.department.id = :did and i.status = :ref and i.id <> :id and "
            + "i.held = false and ((:mine = 'NORMAL' and i.priority = 'URGENT') or (i.priority = :mine and (i.weight > :w or (i.weight = :w and (i.referredAt < :at or (i.referredAt = :at and i.id < :id))))))")
    long countAhead(@Param("did") Long departmentId, @Param("ref") IssueStatus referred, @Param("id") Long id,
                    @Param("mine") String priority, @Param("w") int weight, @Param("at") java.time.Instant referredAt);

    @Query("select i from CaseIssue i join fetch i.churchCase c where i.status = :s and i.department is not null")
    List<CaseIssue> findAllInDepartments(@Param("s") IssueStatus status);

    /** Issues passed up to Sera Askiyajie (level 1) or Papas (level 2) and not finished yet. */
    @Query("select i from CaseIssue i where i.handlerLevel between :min and :max and i.status <> :resolved and i.referredAt >= :from and i.referredAt < :to order by i.referredAt asc, i.id asc")
    Page<CaseIssue> findAtLevel(@Param("min") int min, @Param("max") int max, @Param("resolved") IssueStatus resolved, @Param("from") java.time.Instant from, @Param("to") java.time.Instant to, Pageable pageable);

    long countByDepartmentIdAndStatus(Long departmentId, IssueStatus status);

    /** Issues of a case that have already left the reception desk (sent to a department or passed up) or are finished. */
    @Query("select count(i) from CaseIssue i where i.churchCase.id = :caseId and (i.status <> com.churchdesk.enums.IssueStatus.NEW or i.handlerLevel > 0 or i.department is not null)")
    long countLeftDesk(@Param("caseId") Long caseId);

    @Query("select count(i) from CaseIssue i where i.id = :issueId and (i.status <> com.churchdesk.enums.IssueStatus.NEW or i.handlerLevel > 0 or i.department is not null)")
    long issueLeftDesk(@Param("issueId") Long issueId);
}
