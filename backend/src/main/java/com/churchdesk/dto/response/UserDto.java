package com.churchdesk.dto.response;

import jakarta.validation.constraints.*;
import com.churchdesk.enums.Role;
import com.churchdesk.model.AppUser;

public record UserDto(Long id, String username, String fullName, Role role, boolean active, Long departmentId, String departmentName,
                      String phone, String email, String jobTitle, boolean canViewAll, String subCity, boolean mustChangePassword, boolean unitHead, boolean hrAccess, boolean canNotice, boolean deptHr, boolean deptNotice, boolean deptRegister, boolean deptAnnounce, boolean deptBulk, boolean deptLog, boolean deptAnnounceSend) {
    public static UserDto of(AppUser u) {
        return new UserDto(u.getId(), u.getUsername(), u.getFullName(), u.getRole(), u.isActive(),
                u.getDepartment() == null ? null : u.getDepartment().getId(),
                u.getDepartment() == null ? null : u.getDepartment().getName(),
                u.getPhone(), u.getEmail(), u.getJobTitle(), u.isCanViewAll(), u.getSubCity(), u.isMustChangePassword(), u.isUnitHead(), u.isHrAccess(), u.isCanNotice(),
                u.getDepartment() != null && u.getDepartment().isHrWork(), u.getDepartment() != null && u.getDepartment().isNoticeWork(),
                u.getDepartment() != null && u.getDepartment().isCanRegister(),
                u.getDepartment() != null && u.getDepartment().isAnnounceWork(),
                u.getDepartment() != null && u.getDepartment().isBulkWork(),
                u.getDepartment() != null && u.getDepartment().isLogWork(),
                u.getDepartment() != null && u.getDepartment().isAnnounceSend());
    }
}
