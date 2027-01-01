package org.sltech.hinkle.Employee.BusinessLayer;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;
import org.sltech.hinkle.Employee.Mapper.EmployeeResponseMapper;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeRegistrationRequest;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeResponseDTO;
import org.sltech.hinkle.appointment.BusinessLayer.EmployeeCapacityService;
import org.sltech.hinkle.security.Role;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class EmployeeServiceImpl implements EmployeeService{

    private final EmployeeRepository repository;
    private final FirebaseAuth firebaseAuth;
    private static final String EMPLOYEE_ROLE = "EMPLOYEE";
    private static final String OWNER_ROLE = "OWNER";
    private final EmployeeResponseMapper mapper;
    private final EmployeeCapacityService capacityService;

    public EmployeeServiceImpl(EmployeeRepository repository, FirebaseAuth firebaseAuth,EmployeeResponseMapper mapper, EmployeeCapacityService capacityService) {
        this.repository = repository;
        this.firebaseAuth = firebaseAuth;
        this.mapper=mapper;
        this.capacityService = capacityService;
    }

    @Override
    public EmployeeResponseDTO registerEmployee(
            String ownerIdToken,
            String employeeIdToken,
            EmployeeRegistrationRequest request) {

        UserRecord owner = getFirebaseUserFromToken(ownerIdToken);
        if (!OWNER_ROLE.equals(owner.getCustomClaims().get("role"))) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Only an owner can register an employee");
        }

        UserRecord firebaseEmployee = getFirebaseUserFromToken(employeeIdToken);
        String employeeUid = firebaseEmployee.getUid();

        if (owner.getUid().equals(employeeUid)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "The owner account cannot be registered as an employee");
        }

        String email = firebaseEmployee.getEmail();
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Firebase account has no email");
        }

        Map<String, Object> claims = new HashMap<>(firebaseEmployee.getCustomClaims());
        Object currentRole = claims.get("role");
        if (currentRole != null && !EMPLOYEE_ROLE.equals(currentRole)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Firebase account already has a different role");
        }

       Employee employee = repository.findEmployeeByFirebaseUid(employeeUid).orElse(null);

        if (employee == null) {
            try {
                claims.put("role", EMPLOYEE_ROLE);
                firebaseAuth.setCustomUserClaims(employeeUid, claims);

                employee = capacityService.saveEmployee(Employee.builder()
                        .employeeId(UUID.randomUUID())
                        .firebaseUid(employeeUid)
                        .firstName(request.firstName().trim())
                        .lastName(request.lastName().trim())
                        .phoneNumber(request.phoneNumber().trim())
                        .email(email)
                        .role(Role.EMPLOYEE)
                        .isOwner(false)
                        .hourlyRate(0)
                        .build());
            } catch (FirebaseAuthException | RuntimeException exception) {
                try {
                    firebaseAuth.deleteUser(employeeUid);
                } catch (FirebaseAuthException deleteException) {
                    exception.addSuppressed(deleteException);
                }

                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Could not create the employee account",
                        exception);
            }
        }

        return new EmployeeResponseDTO(
                employee.getLastName(),
                employee.getFirstName(),
                employee.getEmail(),
                employee.getPhoneNumber());
    }

    private UserRecord getFirebaseUserFromToken(String idToken) {
        try {
            FirebaseToken verifiedToken = firebaseAuth.verifyIdToken(idToken, false);
            return firebaseAuth.getUser(verifiedToken.getUid());
        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Invalid Firebase ID token", exception);
        }
    }


    @Override
    public List<EmployeeResponseDTO> getAllEmployees() {
        return repository.findAll().stream()
                .map(employee -> new EmployeeResponseDTO(
                        employee.getLastName(),
                        employee.getFirstName(),
                        employee.getEmail(),
                        employee.getPhoneNumber()))
                .toList();
    }


}