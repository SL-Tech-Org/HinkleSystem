package org.sltech.hinkle.services.DataAccessLayer;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceRepository extends JpaRepository<Service, UUID> {


    List<Service> findByActiveTrueOrderByNameAscIdAsc();

    Optional<Service> findByIdAndActiveTrue(UUID id);

    List<Service> findAllByActiveTrueAndDurationMinutesIsNotNullOrderByNameAscIdAsc();
    Optional<Service> findByIdAndActiveTrueAndDurationMinutesIsNotNull(UUID id);
}