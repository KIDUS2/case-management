package com.churchdesk.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import com.churchdesk.model.Department;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    boolean existsByNameIgnoreCaseAndSubCityIsNull(String name);
    boolean existsByNameIgnoreCaseAndSubCityIgnoreCase(String name, String subCity);
    List<Department> findAllByOrderByNameAsc();
}
