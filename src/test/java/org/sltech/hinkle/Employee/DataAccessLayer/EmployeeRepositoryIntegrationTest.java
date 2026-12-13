package org.sltech.hinkle.Employee.DataAccessLayer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
class EmployeeRepositoryIntegrationTest {

    @Autowired
    private EmployeeRepository employeeRepository;

    @Test
    void findsEmployeeByFirebaseUid() {
        Employee employee = newEmployee();
        employeeRepository.saveAndFlush(employee);

        var result = employeeRepository.findEmployeeByFirebaseUid(employee.getFirebaseUid());

        assertThat(result).isPresent();
        assertThat(result.get().getEmployeeId()).isEqualTo(employee.getEmployeeId());
        assertThat(result.get().getFirstName()).isEqualTo("Test");
    }

    @Test
    void returnsEmptyWhenFirebaseUidDoesNotExist() {
        assertThat(employeeRepository.findEmployeeByFirebaseUid("fake-firebase-uid"))
                .isEmpty();
    }

    @Test
    void findsEmployeeByEmployeeId() {
        Employee employee = newEmployee();
        employeeRepository.saveAndFlush(employee);

        var result = employeeRepository.findByEmployeeId(employee.getEmployeeId());

        assertThat(result).isPresent();
        assertThat(result.get().getFirebaseUid()).isEqualTo(employee.getFirebaseUid());
    }

    @Test
    void returnsEmptyWhenEmployeeIdDoesNotExist() {
        assertThat(employeeRepository.findByEmployeeId(UUID.randomUUID()))
                .isEmpty();
    }

    @Test
    void findAllIncludesSavedEmployee() {
        Employee employee = newEmployee();
        employeeRepository.saveAndFlush(employee);

        assertThat(employeeRepository.findAll())
                .extracting(Employee::getEmployeeId)
                .contains(employee.getEmployeeId());
    }

    private Employee newEmployee() {
        Employee employee = new Employee();
        employee.setEmployeeId(UUID.randomUUID());
        employee.setFirebaseUid("fake-firebase-uid-" + UUID.randomUUID());
        employee.setFirstName("Test");
        employee.setLastName("Employee");
        employee.setPhoneNumber("555-0100");
        employee.setEmail("test@example.com");
        employee.setHourlyRate(20.0);
        return employee;
    }
}

