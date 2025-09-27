import React, { useState } from "react";
import {
  Button,
  Card,
  CardHeader,
  CardBody,
  FormGroup,
  Form,
  Input,
  Container,
  Row,
  Col,
} from "reactstrap";

const AddRecipe = () => {
  const [recipeName, setRecipeName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState(null);

  // Xử lý chọn ảnh
  const handleImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setImage(URL.createObjectURL(e.target.files[0]));
    }
  };

  // Xử lý submit
  const handleSubmit = (e) => {
    e.preventDefault();
    console.log({
      recipeName,
      description,
      image,
    });
    // TODO: gửi API để lưu công thức nấu ăn
  };

  return (
    <Container className="mt-5" fluid>
      <Row className="justify-content-center">
        <Col lg="8" md="10">
          <Card className="shadow">
            <CardHeader className="bg-white border-0">
              <h3 className="mb-0">Add New Recipe</h3>
            </CardHeader>
            <CardBody>
              <Form onSubmit={handleSubmit}>
                {/* Recipe Name */}
                <FormGroup>
                  <label className="form-control-label">Recipe Name</label>
                  <Input
                    type="text"
                    placeholder="Enter recipe name"
                    value={recipeName}
                    onChange={(e) => setRecipeName(e.target.value)}
                  />
                </FormGroup>

                {/* Description */}
                <FormGroup>
                  <label className="form-control-label">Description</label>
                  <Input
                    type="textarea"
                    rows="4"
                    placeholder="Enter description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </FormGroup>

                {/* Image Upload */}
                <FormGroup>
                  <label className="form-control-label">Recipe Image</label>
                  <Input type="file" onChange={handleImageChange} />
                  <div className="mt-3">
                    <img
                      src={image || "/img/theme/chef.png"} // nếu chưa chọn thì dùng ảnh mặc định
                      alt="Recipe"
                      style={{
                        width: "200px",
                        height: "200px",
                        objectFit: "cover",
                        borderRadius: "10px",
                      }}
                    />
                  </div>
                </FormGroup>

                <Button color="primary" type="submit">
                  Save Recipe
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default AddRecipe;
