package com.churchdesk.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import com.churchdesk.model.TransferRequest;

public interface TransferRequestRepository extends JpaRepository<TransferRequest, Long> {
    @Query("select t from TransferRequest t where (:status = '' or t.status = :status) order by t.requestedAt desc, t.id desc")
    Page<TransferRequest> list(@Param("status") String status, Pageable pageable);
    List<TransferRequest> findByBatchId(String batchId);
    boolean existsByPersonIdAndStatus(Long personId, String status);
    long countByStatus(String status);
}
