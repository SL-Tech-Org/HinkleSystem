package org.sltech.hinkle.service.DataAccessLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@ActiveProfiles("test")
public class ServiceRepositoryTest {

    @Autowired
    private ServiceRepository repository;

    @Autowired
    private jakarta.persistence.EntityManager entityManager;

    private Service activeService;
    private Service inactiveService;

    @Test
    void persistsEnglishContentAndManualOverrides() {
        var english = new org.sltech.hinkle.services.PresentationLayer.EnglishContent();
        english.setDescription("Generated English");
        var overrides = new org.sltech.hinkle.services.PresentationLayer.EnglishContent();
        overrides.setDescription("Owner English");
        activeService.setEnglish(english);
        activeService.setEnglishOverrides(overrides);
        var id = repository.saveAndFlush(activeService).getId();
        entityManager.clear();
        var loaded = repository.findById(id).orElseThrow();
        assertEquals(english, loaded.getEnglish());
        assertEquals(overrides, loaded.getEnglishOverrides());
    }

    @BeforeEach
    void setUp() {

        activeService = new Service();
        activeService.setName("Exterior Wash");
        activeService.setSummary("Exterior hand wash");
        activeService.setDescription("Complete exterior cleaning");
        activeService.setActive(true);

        inactiveService = new Service();
        inactiveService.setName("Professional Waxing");
        inactiveService.setSummary("Vehicle waxing");
        inactiveService.setDescription("Complete vehicle waxing");
        inactiveService.setActive(false);

        activeService = repository.saveAndFlush(activeService);
        inactiveService = repository.saveAndFlush(inactiveService);
    }

    @Test
    void findAllActiveServices_shouldExcludeInactiveServices() {

        List<Service> result =
                repository.findByActiveTrueOrderByNameAscIdAsc();

        assertEquals(1, result.size());
        assertEquals(activeService.getId(), result.getFirst().getId());
        assertTrue(result.getFirst().isActive());
    }

    @Test
    void findByIdAndActiveTrue_whenServiceIsActive_shouldReturnService() {

        Optional<Service> result =
                repository.findByIdAndActiveTrue(activeService.getId());

        assertTrue(result.isPresent());
        assertEquals("Exterior Wash", result.get().getName());
    }

    @Test
    void findByIdAndActiveTrue_whenServiceIsInactive_shouldReturnEmpty() {

        Optional<Service> result =
                repository.findByIdAndActiveTrue(inactiveService.getId());

        assertTrue(result.isEmpty());
    }

    @Test
    void findByIdAndActiveTrue_whenServiceDoesNotExist_shouldReturnEmpty() {

        Optional<Service> result =
                repository.findByIdAndActiveTrue(UUID.randomUUID());

        assertTrue(result.isEmpty());
    }

    @Test
    void findAllActiveServices_shouldReturnServicesInAlphabeticalOrder() {

        Service anotherService = new Service();
        anotherService.setName("Complete Cleaning");
        anotherService.setSummary("Complete cleaning service");
        anotherService.setDescription("Interior and exterior cleaning");
        anotherService.setActive(true);

        repository.saveAndFlush(anotherService);

        List<Service> result =
                repository.findByActiveTrueOrderByNameAscIdAsc();

        assertEquals(2, result.size());
        assertEquals("Complete Cleaning", result.get(0).getName());
        assertEquals("Exterior Wash", result.get(1).getName());
    }
}
