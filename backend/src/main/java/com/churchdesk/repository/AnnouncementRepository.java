package com.churchdesk.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.churchdesk.model.Announcement;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {
    List<Announcement> findTop30ByOrderByIdDesc();
}
