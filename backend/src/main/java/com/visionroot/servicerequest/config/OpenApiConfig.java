package com.visionroot.servicerequest.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI serviceRequestOpenApi() {
        return new OpenAPI().info(new Info()
                .title("Service Request Management API")
                .version("v1")
                .description("Create, track and manage service requests."));
    }
}
