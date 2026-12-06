package org.sltech.hinkle.services.businesslayer;

import java.util.List;
import org.sltech.hinkle.services.dataaccesslayer.OfferedServiceRepository;
import org.springframework.stereotype.Service;

@Service
public class OfferedServiceService {

    private final OfferedServiceRepository repository;
    private final ServiceSummaryMapper mapper;

    public OfferedServiceService(
            OfferedServiceRepository repository,
            ServiceSummaryMapper mapper
    ) {
        this.repository = repository;
        this.mapper = mapper;
    }

    public List<ServiceSummary> listActiveServices() {
        return repository.findByActiveTrueOrderByNameAscIdAsc()
                .stream()
                .map(mapper::toSummary)
                .toList();
    }
}