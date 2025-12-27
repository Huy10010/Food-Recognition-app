import { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  Table,
  Container,
  Row,
  Col,
} from "reactstrap";

import Header from "components/Headers/Header.js";

const Index = () => {
  const [unapprovedRecipes, setUnapprovedRecipes] = useState([]);
  const apiDomain = process.env.REACT_APP_PUBLIC_DOMAIN;

  useEffect(() => {
    const fetchUnapprovedRecipes = async () => {
      try {
        const accessToken = localStorage.getItem("access_token");
        if (!accessToken) {
          console.error("No access token found");
          return;
        }

        const response = await fetch(
          `${apiDomain}/api/recipe/get-recipes-unapproved?page=1&limit=5`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );

        if (!response.ok) throw new Error("Network response was not ok");

        const data = await response.json();
        setUnapprovedRecipes(data);
      } catch (error) {
        console.error("Error fetching unapproved recipes:", error);
      }
    };

    fetchUnapprovedRecipes();
  }, [apiDomain]);

  return (
    <>
      <Header />
      <Container className="mt--7" fluid>
        <Row>
          <Col className="mb-5 mb-xl-0" xl="12">
            <Card className="shadow">
              <CardHeader className="border-0">
                <Row className="align-items-center">
                  <div className="col">
                    <h3 className="mb-0">Unapproved Contributions</h3>
                  </div>
                </Row>
              </CardHeader>
              <Table
                className="align-items-center table-flush"
                responsive
                style={{ minHeight: "430px", overflowY: "auto" }}
              >
                <thead className="thead-light">
                  <tr>
                    <th scope="col">Recipe Name</th>
                    <th scope="col">Image</th>
                    <th scope="col">Type</th>
                    <th scope="col">Status</th>
                    <th scope="col">Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {unapprovedRecipes.length > 0 ? (
                    unapprovedRecipes.map((recipe) => (
                      <tr key={recipe.id_recipe}>
                        <th scope="row">{recipe.name_recipe}</th>
                        <td>
                          <img
                            src={`${apiDomain}/api/file/get-file/recipes/${recipe.image}`}
                            alt={recipe.name_recipe}
                            style={{
                              width: "50px",
                              height: "50px",
                              objectFit: "cover",
                            }}
                          />
                        </td>
                        <td>{recipe.type}</td>
                        <td>{recipe.status}</td>
                        <td>{recipe.summary}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5">No unapproved recipes available</td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Card>
          </Col>
        </Row>
      </Container>
    </>
  );
};

export default Index;
