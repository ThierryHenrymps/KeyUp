package com.keyup.keyup_backend.service;

import com.keyup.keyup_backend.dto.UserResponse;
import com.keyup.keyup_backend.exception.ResourceNotFoundException;
import com.keyup.keyup_backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UserService {

    private final UserRepository users;

    public UserService(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public UserResponse getById(UUID id) {
        return users.findById(id)
                .map(UserResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
    }
}
