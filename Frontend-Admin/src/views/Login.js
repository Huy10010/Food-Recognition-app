import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import ChefLogo from '../assets/img/brand/Logo.png';
import {
  Button,
  Card,
  CardBody,
  FormGroup,
  Form,
  Input,
  InputGroupAddon,
  InputGroupText,
  InputGroup,
  Col,
  Spinner,
} from "reactstrap";

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkLoginStatus = () => {
      const accessToken = localStorage.getItem("access_token");
      if (accessToken) {
        // Nếu đã có access token, chuyển hướng đến /admin/index
        navigate("/admin/index");
      }
    };
    checkLoginStatus();
  }, [navigate]);

  const handleLogin = async () => {
    setLoading(true);
    try {
      const apiDomain = process.env.REACT_APP_PUBLIC_DOMAIN;
      const response = await axios.post(`${apiDomain}/admin/superadmin_login`, {
        username,
        password,
      });

      const { access_token, refresh_token } = response.data;

      // Lưu access token và refresh token vào localStorage
      localStorage.setItem("access_token", access_token);
      localStorage.setItem("refresh_token", refresh_token);

      // Chuyển hướng đến route /admin/index
      navigate("/admin/index");
    } catch (error) {
      setError("Login failed. Please check your username and password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Col lg="5" md="7">
      <Card className="bg-gradient-primary shadow-lg border-0" style={{ borderRadius: '20px' }}>
        <CardBody className="px-lg-5 py-lg-5">
          <div className="text-center text-white mb-4">
            <img src={ChefLogo} alt="Chef Logo" className="mb-2" style={{width: '100px', height: '100px', borderRadius: '50%', boxShadow: '0 6px 12px rgba(0,0,0,0.2)', border: '3px solid rgba(255,255,255,0.3)'}} />
            <h2>Welcome back!</h2>
            <small>Admin dashboard</small>
          </div>
          <Form role="form">
            <FormGroup className="mb-3">
              <InputGroup className="input-group-alternative">
                <InputGroupAddon addonType="prepend">
                  <InputGroupText>
                    <i className="ni ni-single-02" />
                  </InputGroupText>
                </InputGroupAddon>
                <Input
                  placeholder="UserName"
                  type="text"
                  autoComplete="new-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </InputGroup>
            </FormGroup>
            <FormGroup>
              <InputGroup className="input-group-alternative">
                <InputGroupAddon addonType="prepend">
                  <InputGroupText>
                    <i className="ni ni-lock-circle-open" />
                  </InputGroupText>
                </InputGroupAddon>
                <Input
                  placeholder="Password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </InputGroup>
            </FormGroup>
            {error && <div className="text-danger text-center mb-3">{error}</div>}
            <div className="text-center">
              <Button
                className="my-4 btn-block font-weight-bold"
                color="light"
                size="lg"
                type="button"
                onClick={handleLogin}
                disabled={loading}
                style={{ borderRadius: '25px', border: 'none', boxShadow: '0 4px 8px rgba(0,0,0,0.1)' }}
              >
                {loading ? <Spinner size="sm" className="mr-2" /> : <i className="ni ni-key-25 mr-2"></i>}
                {loading ? 'Signing in...' : 'Sign in'}
              </Button>
            </div>
          </Form>
        </CardBody>
      </Card>
    </Col>
  );
};

export default Login;
