package org.sltech.hinkle.Employee.Mapper;

import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeRequestDTO;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeResponseDTO;
import org.springframework.stereotype.Component;

@Component
public class EmployeeResponseMapper {

    public EmployeeResponseDTO toInfo(Employee employee){
        EmployeeResponseDTO empl = new EmployeeResponseDTO();

        empl.setFirstName(employee.getFirstName());
        empl.setLastName(employee.getLastName());
        empl.setPhoneNumber(employee.getPhoneNumber());
        empl.setEmail(employee.getEmail());
        return empl;
    }
}
