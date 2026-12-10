# Etapa 1: compila o .jar com o Maven Wrapper do projeto
FROM docker.io/eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -q dependency:go-offline
COPY src src
# Testes ficam de fora: eles usam Testcontainers, que precisa de Docker dentro do build
RUN ./mvnw -q package -DskipTests

# Etapa 2: imagem final, só com o Java e o .jar
FROM docker.io/eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 1001 keyup && mkdir -p /app/data/files && chown -R keyup /app
USER keyup
COPY --from=build /app/target/*.jar app.jar
# O plano grátis do Render tem 512 MB: deixa a JVM usar só 75% disso
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
