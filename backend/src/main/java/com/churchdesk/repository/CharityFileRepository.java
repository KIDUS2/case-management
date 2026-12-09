package com.churchdesk.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import com.churchdesk.model.CharityFile;

public interface CharityFileRepository extends JpaRepository<CharityFile, Long> {
    List<CharityFile> findByRequestIdOrderByUploadedAtAsc(Long requestId);
}
