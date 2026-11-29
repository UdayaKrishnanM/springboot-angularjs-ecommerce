# Explanation about project
"My project is an e-commerce web application developed using Angular for the frontend and Spring Boot for the backend. I built it primarily to understand full-stack application development and how different technologies work together.

The application follows a layered architecture. On the frontend, Angular handles the user interface, navigation, authentication state and API communication. It uses Angular services to communicate with the backend through HTTP requests.

On the backend, I have used Spring Boot with a controller-service-repository architecture. Controllers handle incoming API requests, services contain the business logic, and repositories interact with the MySQL database using Spring Data JPA and Hibernate.

For security, I implemented Spring Security with JWT-based authentication and role-based authorization, separating normal user and administrator access.

The application also includes product management, cart functionality, order-related backend functionality, password recovery using OTP through Spring Mail, Redis support and payment verification functionality.

Overall, the frontend communicates with the Spring Boot REST APIs, the backend processes the business logic, and the data is persisted in MySQL."


# explain the complete login flow? What happens from the moment the user enters their email and password in Angular until the backend generates the JWT token?

"When a user enters their email and password in Angular, the frontend sends an HTTP POST request to the Spring Boot login API. The controller receives the request and calls the UserService. The service uses Spring Security's AuthenticationManager to authenticate the user. Internally, the DaoAuthenticationProvider retrieves the user details using UserInfoUserDetailsService, which fetches the user from MySQL through UserRepository. Spring Security then uses BCryptPasswordEncoder to compare the entered password with the stored hashed password. If authentication succeeds, the service generates an access token and refresh token using JwtUtils and returns them to the Angular frontend."


# What exactly is AuthenticationManager, and what is the role of DaoAuthenticationProvider in your project?
<img width="779" height="559" alt="image" src="https://github.com/user-attachments/assets/88e16dfc-eb87-43ed-9687-7e4a60877fac" />

"AuthenticationManager is the main component in Spring Security that coordinates the authentication process. It delegates the authentication request to an appropriate AuthenticationProvider. In my project, DaoAuthenticationProvider handles username and password authentication. It retrieves user details using UserDetailsService, which fetches the user from the database, and verifies the password using BCryptPasswordEncoder."



# What is the purpose of JWT in your project, and how does the frontend use the JWT after login?

JWT is used for stateless authentication in my project. After successful login, the Spring Boot backend generates a JWT and sends it to Angular. Angular stores the token and attaches it to subsequent API requests through an HTTP interceptor. On the backend, Spring Security validates the token before allowing access to protected endpoints.




# What is the role of an HTTP interceptor in Angular, and why did you use it in your project?

In my Angular project, I implemented a functional HTTP interceptor to handle authentication centrally. It automatically attaches the JWT access token to protected API requests through the Authorization header. I also implemented token refresh handling when the token is about to expire or when the backend returns a 401 response. This avoids manually adding authentication logic to every API call.







