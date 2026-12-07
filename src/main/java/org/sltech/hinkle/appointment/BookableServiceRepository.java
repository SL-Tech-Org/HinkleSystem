package org.sltech.hinkle.appointment;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BookableServiceRepository extends JpaRepository<BookableService, Long> {
    List<BookableService> findAllByActiveTrueOrderByNameAsc();
    Optional<BookableService> findByIdAndActiveTrue(Long id);
}
