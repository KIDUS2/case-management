package com.churchdesk.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.churchdesk.model.AnnouncementTemplate;

public interface AnnouncementTemplateRepository extends JpaRepository<AnnouncementTemplate, Long> {
    List<AnnouncementTemplate> findAllByOrderBySortNoAscIdAsc();
}
