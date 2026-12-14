package com.churchdesk.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import com.churchdesk.model.HrLetter;

public interface HrLetterRepository extends JpaRepository<HrLetter, Long> {
    Optional<HrLetter> findByCode(String code);
    boolean existsByCode(String code);
    List<HrLetter> findByPersonIdOrderByIssuedAtDesc(Long personId);
    List<HrLetter> findTop200ByOrderByIssuedAtDesc();
    List<HrLetter> findByRequestIdIn(java.util.Collection<Long> ids);
    List<HrLetter> findByRequestIdIsNotNullAndHandedOverAtIsNullAndStatusOrderByIssuedAtAsc(String status);
    long countByRequestIdIsNotNullAndHandedOverAtIsNullAndStatus(String status);
}
