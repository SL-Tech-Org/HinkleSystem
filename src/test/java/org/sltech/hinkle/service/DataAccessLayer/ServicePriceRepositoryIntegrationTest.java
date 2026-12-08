package org.sltech.hinkle.service.DataAccessLayer;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;

@DataJpaTest
@ActiveProfiles("test")
class ServicePriceRepositoryIntegrationTest {
    @Autowired ServiceRepository repository;
    @Autowired EntityManager entityManager;

    private Service service() {
        Service s = new Service();
        s.setName("Test rims");
        s.setSummary("Rims");
        s.setDescription("Clean rims");
        s.setMinDuration(30);
        s.setMaxDuration(60);
        return s;
    }

    private ServicePrice price(MethodType method, String amount) {
        ServicePrice p = new ServicePrice();
        p.setVehicleType(VehicleType.CAR);
        p.setMethodType(method);
        p.setAmount(new BigDecimal(amount));
        p.setPricingType("Per rim");
        return p;
    }

    @Test
    void savesMultipleMethodsAndRemovesOrphan() {
        Service s = service();
        s.addServicePrice(price(MethodType.BY_HAND, "4.00"));
        s.addServicePrice(price(MethodType.BY_MACHINE, "0.00"));
        var id = repository.saveAndFlush(s).getId();
        entityManager.clear();
        Service saved = repository.findById(id).orElseThrow();
        assertEquals(30, saved.getMinDuration());
        assertEquals(60, saved.getMaxDuration());
        assertEquals(2, saved.getServicePrices().size());
        assertTrue(saved.getServicePrices().stream().anyMatch(p -> p.getAmount().signum() == 0));
        ServicePrice p = saved.getServicePrices().getFirst();
        var priceId = p.getServicePriceId();
        assertEquals("Per rim", p.getPricingType());
        assertEquals("CAD", p.getCurrency());
        assertEquals(id, p.getService().getId());
        saved.removeServicePrice(p);
        repository.saveAndFlush(saved);
        entityManager.clear();
        assertNull(entityManager.find(ServicePrice.class, priceId));
        assertEquals(1, repository.findById(id).orElseThrow().getServicePrices().size());
    }

    @Test
    void removingAPriceFromAnotherServiceLeavesItsParentIntact() {
        var first = service();
        var second = service();
        var price = new ServicePrice();
        second.addServicePrice(price);

        first.removeServicePrice(price);

        assertTrue(first.getServicePrices().isEmpty());
        assertEquals(java.util.List.of(price), second.getServicePrices());
        assertSame(second, price.getService());
    }

    @Test
    void rejectsDuplicateCombination() {
        Service s = service();
        s.addServicePrice(price(MethodType.BY_HAND, "4.00"));
        s.addServicePrice(price(MethodType.BY_HAND, "5.00"));
        assertThrows(DataIntegrityViolationException.class, () -> repository.saveAndFlush(s));
    }
}
