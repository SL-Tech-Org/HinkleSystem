package org.sltech.hinkle.services.DataAccessLayer;

import org.springframework.data.jpa.repository.JpaRepository;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceRepository extends JpaRepository<Service, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Service s where s.id = :id")
    Optional<Service> findForUpdate(@Param("id") UUID id);

    List<Service> findByActiveTrueOrderByNameAscIdAsc();

    Optional<Service> findByIdAndActiveTrue(UUID id);

    List<Service> findAllByOrderByNameAscIdAsc();

    List<Service> findAllByActiveTrueAndMaxDurationIsNotNullOrderByNameAscIdAsc();

    Optional<Service> findByIdAndActiveTrueAndMaxDurationIsNotNull(UUID id);
}
