FROM eclipse-temurin:21-jre
WORKDIR /app
COPY hinkle.jar /app/hinkle.jar
RUN chmod 0644 /app/hinkle.jar
RUN useradd --system --uid 10001 --home-dir /app hinkle
USER 10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/hinkle.jar"]
