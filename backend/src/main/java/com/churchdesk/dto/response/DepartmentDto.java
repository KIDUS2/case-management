package com.churchdesk.dto.response;

import org.springframework.web.bind.annotation.*;

public record DepartmentDto(Long id, String name, String handlesCategory, boolean active, long staff, Integer morningSpots, Integer afternoonSpots, String subCity, boolean hrWork, boolean noticeWork, boolean canRegister, boolean announceWork, boolean bulkWork, boolean logWork, boolean announceSend) {}
