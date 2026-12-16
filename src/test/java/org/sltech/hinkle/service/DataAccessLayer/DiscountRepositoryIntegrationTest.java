package org.sltech.hinkle.service.DataAccessLayer;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.Discount;
import org.sltech.hinkle.services.DataAccessLayer.DiscountRepository;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@ActiveProfiles("test")
class DiscountRepositoryIntegrationTest {

    @Autowired
    private DiscountRepository discountRepository;

    @Autowired
    private ServiceRepository serviceRepository;

    @Autowired
    private EntityManager entityManager;

    private Service createService() {
        Service service = new Service();
        service.setName("Test service");
        service.setSummary("Test summary");
        service.setDescription("Test description");
        service.setMinDuration(30);
        service.setMaxDuration(60);

        return service;
    }

    private Discount createDiscount(Service service) {
        Discount discount = new Discount();
        discount.setDiscountId(UUID.randomUUID());
        discount.setPercentageOff(new BigDecimal("15.00"));
        discount.setDescription("Summer promotion");
        discount.setStartDate(LocalDate.of(2026, 6, 1));
        discount.setEndDate(LocalDate.of(2026, 6, 30));
        discount.setActive(true);
        discount.setServices(new ArrayList<>(List.of(service)));

        return discount;
    }

    @Test
    void savesDiscountWithLinkedServices() {
        Service service = serviceRepository.save(createService());
        Discount discount = createDiscount(service);

        UUID discountId = discountRepository.saveAndFlush(discount)
                .getDiscountId();

        entityManager.clear();

        Discount savedDiscount = discountRepository.findById(discountId)
                .orElseThrow();

        assertEquals(new BigDecimal("15.00"), savedDiscount.getPercentageOff());
        assertEquals("Summer promotion", savedDiscount.getDescription());
        assertTrue(savedDiscount.isActive());
        assertEquals(1, savedDiscount.getServices().size());
        assertEquals(
                service.getId(),
                savedDiscount.getServices().getFirst().getId()
        );
    }

    @Test
    void updatesDiscountInformation() {
        Service service = serviceRepository.save(createService());
        Discount discount = discountRepository.save(createDiscount(service));

        discount.setPercentageOff(new BigDecimal("20.00"));
        discount.setDescription("Updated promotion");

        discountRepository.saveAndFlush(discount);
        entityManager.clear();

        Discount updatedDiscount = discountRepository
                .findById(discount.getDiscountId())
                .orElseThrow();

        assertEquals(new BigDecimal("20.00"), updatedDiscount.getPercentageOff());
        assertEquals("Updated promotion", updatedDiscount.getDescription());
    }

    @Test
    void deletesDiscountWithoutDeletingLinkedServices() {
        Service service = serviceRepository.save(createService());
        Discount discount = discountRepository.save(createDiscount(service));

        UUID discountId = discount.getDiscountId();
        UUID serviceId = service.getId();

        discountRepository.deleteById(discountId);
        discountRepository.flush();

        entityManager.clear();

        assertFalse(discountRepository.existsById(discountId));

        Service remainingService = serviceRepository.findById(serviceId)
                .orElseThrow();

        assertTrue(remainingService.getDiscounts().isEmpty());
    }
}
