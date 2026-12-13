package org.sltech.hinkle.Employee.Mapper;


import org.junit.jupiter.api.Test;
import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeResponseDTO;

import static org.assertj.core.api.Assertions.assertThat;

class EmployeeResponseMapperTest {

    @Test
    void mapsEmployeeFieldsToResponseDto() {
        // Arrange: create an employee with known field values.
        Employee employee = new Employee();
        employee.setFirstName("Ada");
        employee.setLastName("Lovelace");
        employee.setPhoneNumber("514-555-0100");
        employee.setEmail("ada@example.com");

        // Act: map the employee to the response DTO.
        EmployeeResponseDTO response =
                new EmployeeResponseMapper().toInfo(employee);

        // Assert: each DTO field matches the corresponding employee field.
        assertThat(response.getFirstName()).isEqualTo("Ada");
        assertThat(response.getLastName()).isEqualTo("Lovelace");
        assertThat(response.getPhoneNumber()).isEqualTo("514-555-0100");
        assertThat(response.getEmail()).isEqualTo("ada@example.com");
    }
}
