package org.sltech.hinkle.appointment.BusinessLayer;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacity;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacityRepository;
import org.sltech.hinkle.security.Role;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmployeeCapacityServiceImplTest {

    @Mock
    private EmployeeRepository employees;

    @Mock
    private ServiceRepository services;

    @Mock
    private EmployeeServiceCapacityRepository capacities;

    @InjectMocks
    private EmployeeCapacityServiceImpl capacityService;

    @Test
    void createsCapacityForEveryServiceWhenEmployeeIsRegistered() {
        Employee employee = Employee.builder()
                .firebaseUid("employee-a")
                .role(Role.EMPLOYEE)
                .build();

        Service firstService = new Service();
        firstService.setId(UUID.randomUUID());

        Service secondService = new Service();
        secondService.setId(UUID.randomUUID());

        when(employees.save(employee)).thenReturn(employee);
        when(services.findAll()).thenReturn(
                List.of(firstService, secondService)
        );

        Employee savedEmployee = capacityService.saveEmployee(employee);

        assertThat(savedEmployee).isSameAs(employee);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<EmployeeServiceCapacity>> captor =
                ArgumentCaptor.forClass(List.class);

        verify(capacities).saveAll(captor.capture());

        List<EmployeeServiceCapacity> savedCapacities = captor.getValue();

        assertThat(savedCapacities).hasSize(2);

        assertThat(savedCapacities)
                .extracting(EmployeeServiceCapacity::getServiceId)
                .containsExactlyInAnyOrder(
                        firstService.getId(),
                        secondService.getId()
                );

        assertThat(savedCapacities).allSatisfy(capacity -> {
            assertThat(capacity.getEmployeeId()).isEqualTo("employee-a");
            assertThat(capacity.getCapacity()).isEqualTo(1);
        });
    }

    @Test
    void savesEmployeeWhenNoServicesExist() {
        Employee employee = Employee.builder()
                .firebaseUid("employee-a")
                .role(Role.EMPLOYEE)
                .build();

        when(employees.save(employee)).thenReturn(employee);
        when(services.findAll()).thenReturn(List.of());

        Employee savedEmployee = capacityService.saveEmployee(employee);

        assertThat(savedEmployee).isSameAs(employee);
        verify(employees).save(employee);
        verify(capacities).saveAll(List.of());
    }

    @Test
    void createsCapacityForExistingEmployeesWhenServiceIsCreated() {
        UUID serviceId = UUID.randomUUID();

        Employee firstEmployee = Employee.builder()
                .firebaseUid("employee-a")
                .role(Role.EMPLOYEE)
                .build();

        Employee secondEmployee = Employee.builder()
                .firebaseUid("employee-b")
                .role(Role.EMPLOYEE)
                .build();

        when(employees.findAll()).thenReturn(
                List.of(firstEmployee, secondEmployee)
        );

        capacityService.createCapacitiesForService(serviceId);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<EmployeeServiceCapacity>> captor =
                ArgumentCaptor.forClass(List.class);

        verify(capacities).saveAll(captor.capture());

        assertThat(captor.getValue()).hasSize(2);

        assertThat(captor.getValue())
                .extracting(EmployeeServiceCapacity::getEmployeeId)
                .containsExactlyInAnyOrder("employee-a", "employee-b");

        assertThat(captor.getValue()).allSatisfy(capacity -> {
            assertThat(capacity.getServiceId()).isEqualTo(serviceId);
            assertThat(capacity.getCapacity()).isEqualTo(1);
        });
    }

    @Test
    void createsNoCapacitiesWhenNoEmployeesExist() {
        UUID serviceId = UUID.randomUUID();

        when(employees.findAll()).thenReturn(List.of());

        capacityService.createCapacitiesForService(serviceId);

        verify(capacities).saveAll(List.of());
    }
}