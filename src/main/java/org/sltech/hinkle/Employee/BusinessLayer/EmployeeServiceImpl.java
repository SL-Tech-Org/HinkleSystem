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

    public EmployeeServiceImpl(EmployeeRepository repository, FirebaseAuth firebaseAuth,EmployeeResponseMapper mapper) {
        this.repository = repository;
        this.firebaseAuth = firebaseAuth;
        this.mapper=mapper;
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

                employee = repository.save(Employee.builder()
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

//    @Override
//    public EmployeeResponseDTO registerEmployee(
//            String ownerIdToken,
//            String employeeIdToken,
//            EmployeeRegistrationRequest request) {
//
//        // The owner token authorizes this registration.
//        UserRecord owner = getFirebaseUserFromToken(ownerIdToken);
//        if (!OWNER_ROLE.equals(owner.getCustomClaims().get("role"))) {
//            throw new ResponseStatusException(
//                    HttpStatus.FORBIDDEN, "Only an owner can register an employee");
//        }
//
//        // The employee token identifies the Firebase account created by the frontend.
//        UserRecord firebaseEmployee = getFirebaseUserFromToken(employeeIdToken);
//        String employeeUid = firebaseEmployee.getUid();
//
//        if (owner.getUid().equals(employeeUid)) {
//            throw new ResponseStatusException(
//                    HttpStatus.BAD_REQUEST, "The owner account cannot be registered as an employee");
//        }
//
//        String email = firebaseEmployee.getEmail();
//        if (email == null || email.isBlank()) {
//            throw new ResponseStatusException(
//                    HttpStatus.BAD_REQUEST, "Firebase account has no email");
//        }
//
//        Map<String, Object> originalClaims =
//                new HashMap<>(firebaseEmployee.getCustomClaims());
//
//        Object currentRole = originalClaims.get("role");
//        if (currentRole != null && !EMPLOYEE_ROLE.equals(currentRole)) {
//            throw new ResponseStatusException(
//                    HttpStatus.CONFLICT, "Firebase account already has a different role");
//        }
//
//        Employee employee = repository.findEmployeeByFirebaseUid(employeeUid).orElse(null);
//        boolean needsSave = employee == null;
//
//        if (needsSave) {
//            employee = Employee.builder()
//                    .employeeId(UUID.randomUUID())
//                    .firebaseUid(employeeUid)
//                    .firstName(request.firstName().trim())
//                    .lastName(request.lastName().trim())
//                    .phoneNumber(request.phoneNumber().trim())
//                    .email(email)
//                    .role(Role.EMPLOYEE)
//                    .isOwner(false)
//                    .hourlyRate(0)
//                    .build();
//        }
//
//        // Preserve any other custom claims on the employee Firebase account.
//        if (currentRole == null) {
//            Map<String, Object> employeeClaims = new HashMap<>(originalClaims);
//            employeeClaims.put("role", EMPLOYEE_ROLE);
//
//            try {
//                firebaseAuth.setCustomUserClaims(employeeUid, employeeClaims);
//            } catch (FirebaseAuthException exception) {
//                throw new ResponseStatusException(
//                        HttpStatus.SERVICE_UNAVAILABLE,
//                        "Could not assign employee access",
//                        exception);
//            }
//        }
//
//        if (needsSave) {
//            try {
//                employee = repository.save(employee);
//            } catch (RuntimeException saveException) {
//                if (currentRole == null) {
//                    try {
//                        // Undo the role change if saving the profile fails.
//                        firebaseAuth.setCustomUserClaims(employeeUid, originalClaims);
//                    } catch (FirebaseAuthException rollbackException) {
//                        saveException.addSuppressed(rollbackException);
//                    }
//                }
//
//                throw new ResponseStatusException(
//                        HttpStatus.SERVICE_UNAVAILABLE,
//                        "Could not save the employee profile",
//                        saveException);
//            }
//        }
//
//        return new EmployeeResponseDTO(
//                employee.getLastName(),
//                employee.getFirstName(),
//                employee.getEmail(),
//                employee.getPhoneNumber());
//    }
//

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
