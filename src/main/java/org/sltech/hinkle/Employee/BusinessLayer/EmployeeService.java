package org.sltech.hinkle.Employee.BusinessLayer;

import org.sltech.hinkle.Customer.PresentationLayer.CustomerRegistrationRequest;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeRegistrationRequest;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeResponseDTO;

import java.util.List;

public interface EmployeeService {

    EmployeeResponseDTO registerEmployee(String ownerIdToken,
                                         String employeeIdToken,
                                         EmployeeRegistrationRequest request);

    List<EmployeeResponseDTO> getAllEmployees();
}
