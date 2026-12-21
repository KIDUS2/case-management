package com.churchdesk.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;
import com.churchdesk.enums.WorkingStatus;
import com.churchdesk.model.Person;

public interface PersonRepository extends JpaRepository<Person, Long> {
    Optional<Person> findFirstByFullNameIgnoreCaseAndChurchId(String fullName, Long churchId);

    Optional<Person> findFirstByEmployeeIdIgnoreCase(String employeeId);
    Optional<Person> findFirstByChurchRefIgnoreCase(String churchRef);
    Optional<Person> findFirstBySebekaGubayeNoIgnoreCase(String sebekaGubayeNo);
    Optional<Person> findFirstByFullNameIgnoreCaseAndMotherNameIgnoreCase(String fullName, String motherName);
    List<Person> findByFirstNameIsNull();
    boolean existsByEmployeeId(String employeeId);
    List<Person> findByEmployeeIdIsNullAndWorkingStatusNot(String status);

    /** People whose main phone, or any extra phone, ends with these 9 digits, however it was typed (spaces, dashes, +251). */
    @Query(value = "select p.id from person p where regexp_replace(coalesce(p.phone,''), '[^0-9]', '', 'g') like '%' || :tail "
            + "or regexp_replace(coalesce(p.extra_phones,''), '[^0-9\\n]', '', 'g') ~ ('(^|\\n)[0-9]*' || :tail || '($|\\n)')", nativeQuery = true)
    List<Long> idsByPhoneTail(@Param("tail") String last9);

    @Query("select p from Person p join fetch p.church where (lower(p.fullName) like :pattern or lower(concat(coalesce(p.title,''),' ',p.fullName)) like :pattern or lower(coalesce(p.employeeId,'')) like :digits or lower(coalesce(p.churchRef,'')) like :pattern or coalesce(p.phone,'') like :pattern or coalesce(p.phone,'') like :digits or lower(coalesce(p.motherName,'')) like :pattern or lower(coalesce(p.sebekaGubayeNo,'')) like :pattern) order by p.fullName")
    List<Person> search(@Param("pattern") String pattern, @Param("digits") String digits, Pageable pageable);

    /** People with this title (code), for a search that is only a title ("ቀሲስ"). */
    @Query("select p from Person p join fetch p.church where p.title = :title order by p.fullName")
    List<Person> withTitle(@Param("title") String title, Pageable pageable);

    @Query(value = "select p from Person p join fetch p.church c where (:cid is null or c.id = :cid) and (lower(p.fullName) like :q or lower(coalesce(p.employeeId,'')) like :q or lower(coalesce(p.churchRef,'')) like :q or lower(coalesce(p.phone,'')) like :q or lower(coalesce(p.profession,'')) like :q or lower(coalesce(p.motherName,'')) like :q or lower(coalesce(p.christianName,'')) like :q) and (:all = true or p.workingStatus <> 'CHURCH_MEMBER') and (:subCity = '' or c.subCity = :subCity) and (:byAge = false or (p.birthDate is not null and p.birthDate between :bornFrom and :bornTo)) and ((:status = '' and p.workingStatus <> 'LEFT') or p.workingStatus = :status)",
           countQuery = "select count(p) from Person p join p.church c where (:cid is null or c.id = :cid) and (lower(p.fullName) like :q or lower(coalesce(p.employeeId,'')) like :q or lower(coalesce(p.churchRef,'')) like :q or lower(coalesce(p.phone,'')) like :q or lower(coalesce(p.profession,'')) like :q or lower(coalesce(p.motherName,'')) like :q or lower(coalesce(p.christianName,'')) like :q) and (:all = true or p.workingStatus <> 'CHURCH_MEMBER') and (:subCity = '' or c.subCity = :subCity) and (:byAge = false or (p.birthDate is not null and p.birthDate between :bornFrom and :bornTo)) and ((:status = '' and p.workingStatus <> 'LEFT') or p.workingStatus = :status)")
    org.springframework.data.domain.Page<Person> directory(@Param("q") String q, @Param("cid") Long churchId, @Param("all") boolean all, @Param("subCity") String subCity,
            @Param("byAge") boolean byAge, @Param("bornFrom") java.time.LocalDate bornFrom, @Param("bornTo") java.time.LocalDate bornTo, @Param("status") String status, Pageable pageable);

    /** Employees per church (members who are not employees are not counted). */
    @Query("select c.id, c.name, c.subCity, count(p.id) from Church c left join Person p on p.church = c and p.workingStatus not in ('CHURCH_MEMBER','LEFT') group by c.id, c.name, c.subCity order by c.name")
    java.util.List<Object[]> headcountByChurch();
}
