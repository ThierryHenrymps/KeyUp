package com.keyup.keyup_backend.controller;

import com.keyup.keyup_backend.dto.EncryptedItemRequest;
import com.keyup.keyup_backend.dto.EncryptedItemResponse;
import com.keyup.keyup_backend.security.CurrentUser;
import com.keyup.keyup_backend.service.PasswordEntryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/passwords")
public class PasswordEntryController {

    private final PasswordEntryService service;

    public PasswordEntryController(PasswordEntryService service) {
        this.service = service;
    }

    @GetMapping
    public List<EncryptedItemResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(CurrentUser.id(jwt));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EncryptedItemResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody EncryptedItemRequest request) {
        return service.create(CurrentUser.id(jwt), request.encryptedData());
    }

    @PutMapping("/{id}")
    public EncryptedItemResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                        @Valid @RequestBody EncryptedItemRequest request) {
        return service.update(CurrentUser.id(jwt), id, request.encryptedData());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.delete(CurrentUser.id(jwt), id);
    }
}
