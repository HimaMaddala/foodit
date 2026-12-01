package com.foodit.order.catalogclient;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.UUID;

@Component
public class CoreCatalogClient {

    private final RestClient restClient;
    private final String internalToken;

    public CoreCatalogClient(
            @Value("${foodit.core.base-url}") String baseUrl,
            @Value("${foodit.core.internal-token}") String internalToken
    ) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(2));

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
        this.internalToken = internalToken;
    }

    public InternalMenuItemDto fetchMenuItem(UUID menuItemId) {
        try {
            InternalMenuItemDto item = restClient.get()
                    .uri("/internal/menu-items/{id}", menuItemId)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(InternalMenuItemDto.class);

            if (item == null) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Catalog service returned empty response");
            }
            return item;
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Menu item not found");
        } catch (RestClientException ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Catalog service is currently unavailable. Please try again shortly."
            );
        }
    }
}
