package org.sltech.hinkle.services.dataaccesslayer;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OfferedServiceRepository extends JpaRepository<OfferedService, Long> {

    List<OfferedService> findByActiveTrueOrderByNameAscIdAsc();
}