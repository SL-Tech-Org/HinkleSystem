package org.sltech.hinkle.services.DataAccessLayer;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceRepository extends JpaRepository<Service, UUID> {
    List<Service> findByActiveTrueOrderByNameAscIdAsc();

    Optional<Service> findByIdAndActiveTrue(UUID id);

    List<Service> findAllByOrderByNameAscIdAsc();

    List<Service> findAllByActiveTrueAndMaxDurationIsNotNullOrderByNameAscIdAsc();

    Optional<Service> findByIdAndActiveTrueAndMaxDurationIsNotNull(UUID id);
}
