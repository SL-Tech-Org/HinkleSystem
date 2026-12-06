package org.sltech.hinkle.services.dataaccesslayer;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OfferedServiceRepository extends JpaRepository<OfferedService,  UUID> {

    List<OfferedService> findByServiceStatusOrderByNameAscIdAsc(String serviceStatus);
}