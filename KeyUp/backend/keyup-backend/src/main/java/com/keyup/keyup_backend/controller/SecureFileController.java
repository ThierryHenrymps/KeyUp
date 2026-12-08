package com.keyup.keyup_backend.controller;

import com.keyup.keyup_backend.dto.Ciphertext;
import com.keyup.keyup_backend.dto.FileMetadataRequest;
import com.keyup.keyup_backend.dto.FileResponse;
import com.keyup.keyup_backend.exception.InvalidFileException;
import com.keyup.keyup_backend.security.CurrentUser;
import com.keyup.keyup_backend.service.SecureFileService;
import jakarta.validation.Valid;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/files")
public class SecureFileController {

    private static final Pattern CIPHERTEXT = Pattern.compile(Ciphertext.PATTERN);
    private static final int MAX_METADATA_CHARS = 20_000;

    private final SecureFileService service;

    public SecureFileController(SecureFileService service) {
        this.service = service;
    }

    @GetMapping
    public List<FileResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(CurrentUser.id(jwt));
    }

    /** Recebe o arquivo ja cifrado no navegador ("file") e os metadados cifrados ("encryptedMetadata"). */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public FileResponse upload(@AuthenticationPrincipal Jwt jwt,
                               @RequestPart("file") MultipartFile file,
                               @RequestPart("encryptedMetadata") String encryptedMetadata) throws IOException {
        if (encryptedMetadata.length() > MAX_METADATA_CHARS || !CIPHERTEXT.matcher(encryptedMetadata).matches()) {
            throw new InvalidFileException("Metadados do arquivo inválidos.");
        }
        if (file.isEmpty()) {
            throw new InvalidFileException("Arquivo vazio.");
        }
        return service.upload(CurrentUser.id(jwt), encryptedMetadata, file.getInputStream());
    }

    @PutMapping("/{id}")
    public FileResponse updateMetadata(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                       @Valid @RequestBody FileMetadataRequest request) {
        return service.updateMetadata(CurrentUser.id(jwt), id, request.encryptedMetadata());
    }

    /** Devolve o blob cifrado. O navegador decifra e salva com o nome original. */
    @GetMapping("/{id}/content")
    public ResponseEntity<InputStreamResource> download(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        SecureFileService.Download download = service.download(CurrentUser.id(jwt), id);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .contentLength(download.size())
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("keyup-file.enc").build().toString())
                .body(new InputStreamResource(download.content()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.delete(CurrentUser.id(jwt), id);
    }
}
