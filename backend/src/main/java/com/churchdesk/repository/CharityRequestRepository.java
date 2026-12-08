package com.churchdesk.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.churchdesk.model.CharityRequest;

public interface CharityRequestRepository extends JpaRepository<CharityRequest, Long> {
    boolean existsByCode(String code);
    long countByRequestType(String requestType);
}
