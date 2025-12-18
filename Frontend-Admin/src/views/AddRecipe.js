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
  Label,
  Alert
} from "reactstrap";

const apiDomain = process.env.REACT_APP_PUBLIC_DOMAIN;

const defaultIngredient = { name_ingredient: "", quantity: "", unit: "" };
const defaultStep = { step_number: 1, content: "" };
const defaultVitamin = {
  calcium: "", iron: "", vitamin_a: "", vitamin_c: "", vitamin_d: "", vitamin_e: "",
  vitamin_k: "", vitamin_b1: "", vitamin_b2: "", vitamin_b3: "", vitamin_b5: "",
  vitamin_b6: "", vitamin_b12: "", fiber: ""
};

const defaultNutrition = {
  calories: "", fat: "", saturated_fat: "", carbohydrates: "", sugar: "",
  cholesterol: "", sodium: "", protein: "", alcohol: ""
};

const AddRecipe = () => {
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [type, setType] = useState("Dessert");
  const [status, setStatus] = useState("Published");

  const [ingredients, setIngredients] = useState([ { ...defaultIngredient } ]);
  const [steps, setSteps] = useState([ { ...defaultStep } ]);
  const [nutrition, setNutrition] = useState({ ...defaultNutrition });
  const [vitamins, setVitamins] = useState([ { ...defaultVitamin } ]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Handlers for ingredients
  const handleIngredientChange = (idx, e) => {
    const newIngredients = [...ingredients];
    newIngredients[idx][e.target.name] = e.target.value;
    setIngredients(newIngredients);
  };
  const handleAddIngredient = () => {
    setIngredients([ ...ingredients, { ...defaultIngredient } ]);
  };
  const handleRemoveIngredient = (idx) => {
    const newIngredients = ingredients.filter((_, i) => i !== idx);
    setIngredients(newIngredients.length ? newIngredients : [ { ...defaultIngredient } ]);
  };

  // Handlers for steps
  const handleStepChange = (idx, e) => {
    const newSteps = [...steps];
    newSteps[idx][e.target.name] = e.target.value;
    setSteps(newSteps);
  };
  const handleAddStep = () => {
    setSteps([ ...steps, { ...defaultStep, step_number: steps.length + 1 } ]);
  };
  const handleRemoveStep = (idx) => {
    const newSteps = steps.filter((_, i) => i !== idx).map((step, i) => ({ ...step, step_number: i + 1 }));
    setSteps(newSteps.length ? newSteps : [ { ...defaultStep } ]);
  };

  // Nutrition
  const handleNutritionChange = (e) => {
    setNutrition({ ...nutrition, [e.target.name]: e.target.value });
  };

  // Vitamins
  const handleVitaminChange = (idx, e) => {
    const newVitamins = [...vitamins];
    newVitamins[idx][e.target.name] = e.target.value;
    setVitamins(newVitamins);
  };
  const handleAddVitamin = () => {
    setVitamins([ ...vitamins, { ...defaultVitamin } ]);
  };
  const handleRemoveVitamin = (idx) => {
    const newVitamins = vitamins.filter((_, i) => i !== idx);
    setVitamins(newVitamins.length ? newVitamins : [ { ...defaultVitamin } ]);
  };

  // Image
  const handleImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setImageFile(e.target.files[0]);
      setImagePreview(URL.createObjectURL(e.target.files[0]));
    }
  };

  // Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Validate
    if (!name) { setError("Name is required!"); return; }
    if (!ingredients.length || !ingredients[0].name_ingredient) { setError("At least one ingredient is required!"); return; }
    if (!steps.length || !steps[0].content) { setError("At least one step is required!"); return; }

    const recipeData = {
      name_recipe: name,
      type,
      status,
      summary,
      ingredients,
      nutrition,
      vitamins,
      steps
    };

    const formData = new FormData();
    if (imageFile) formData.append("image", imageFile);
    formData.append("recipe_data", JSON.stringify(recipeData));

    try {
      const response = await fetch(`${apiDomain}/api/recipe/add`, {
        method: "POST",
        body: formData
      });
      const data = await response.json();
      if (response.ok) {
        setSuccess("Thêm thành công! ID: " + data.recipe_id);
        setName(""); setSummary(""); setType("Dessert"); setStatus("Published");
        setImageFile(null); setImagePreview(null);
        setIngredients([ { ...defaultIngredient } ]);
        setSteps([ { ...defaultStep } ]);
        setNutrition({ ...defaultNutrition });
        setVitamins([ { ...defaultVitamin } ]);
      } else {
        setError(data.error || "Lỗi không xác định!");
      }
    } catch (err) {
      setError("Lỗi gửi API: " + err.message);
    }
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
              <Form onSubmit={handleSubmit} encType="multipart/form-data">
                {error && <Alert color="danger">{error}</Alert>}
                {success && <Alert color="success">{success}</Alert>}
                <FormGroup>
                  <Label>Recipe Name</Label>
                  <Input type="text" value={name} onChange={e => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Description</Label>
                  <Input type="textarea" rows="3" value={summary} onChange={e => setSummary(e.target.value)} />
                </FormGroup>
                <FormGroup>
                  <Label>Type</Label>
                  <Input type="select" value={type} onChange={e => setType(e.target.value)}>
                    <option value="Dessert">Dessert</option>
                    <option value="Main Course">Main Course</option>
                    <option value="Appetizer">Appetizer</option>
                    <option value="Beverage">Beverage</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Status</Label>
                  <Input type="select" value={status} onChange={e => setStatus(e.target.value)}>
                    <option value="Published">Published</option>
                    <option value="Draft">Draft</option>
                  </Input>
                </FormGroup>

                {/* Ingredients */}
                <hr />
                <h5>Ingredients</h5>
                {ingredients.map((ingredient, idx) => (
                  <Row key={idx} className="mb-2">
                    <Col md={5}>
                      <Input
                        type="text"
                        name="name_ingredient"
                        placeholder="Ingredient name"
                        value={ingredient.name_ingredient}
                        onChange={e => handleIngredientChange(idx, e)}
                      />
                    </Col>
                    <Col md={3}>
                      <Input
                        type="text"
                        name="quantity"
                        placeholder="Quantity"
                        value={ingredient.quantity}
                        onChange={e => handleIngredientChange(idx, e)}
                      />
                    </Col>
                    <Col md={3}>
                      <Input
                        type="text"
                        name="unit"
                        placeholder="Unit"
                        value={ingredient.unit}
                        onChange={e => handleIngredientChange(idx, e)}
                      />
                    </Col>
                    <Col md={1} className="d-flex align-items-center">
                      <Button color="danger" size="sm" onClick={() => handleRemoveIngredient(idx)}>-</Button>
                    </Col>
                  </Row>
                ))}
                <Button color="success" size="sm" onClick={handleAddIngredient}>+ Add Ingredient</Button>

                {/* Steps */}
                <hr />
                <h5>Steps</h5>
                {steps.map((step, idx) => (
                  <Row key={idx} className="mb-2">
                    <Col md={2}>
                      <Input
                        type="number"
                        name="step_number"
                        min={1}
                        value={step.step_number}
                        onChange={e => handleStepChange(idx, e)}
                        disabled
                      />
                    </Col>
                    <Col md={9}>
                      <Input
                        type="text"
                        name="content"
                        placeholder="Step content"
                        value={step.content}
                        onChange={e => handleStepChange(idx, e)}
                      />
                    </Col>
                    <Col md={1} className="d-flex align-items-center">
                      <Button color="danger" size="sm" onClick={() => handleRemoveStep(idx)}>-</Button>
                    </Col>
                  </Row>
                ))}
                <Button color="success" size="sm" onClick={handleAddStep}>+ Add Step</Button>

                {/* Nutrition */}
                <hr />
                <h5>Nutrition</h5>
                <Row>
                  {Object.keys(defaultNutrition).map((nut, idx) => (
                    <Col md={4} key={nut}>
                      <FormGroup>
                        <Label>{nut.replace(/_/g, ' ').toUpperCase()}</Label>
                        <Input
                          type="text"
                          name={nut}
                          value={nutrition[nut]}
                          onChange={handleNutritionChange}
                        />
                      </FormGroup>
                    </Col>
                  ))}
                </Row>

                {/* Vitamins */}
                <hr />
                <h5>Vitamins</h5>
                {vitamins.map((vitamin, vidx) => (
                  <Row key={vidx}>
                    {Object.keys(defaultVitamin).map((vkey, idx) => (
                      <Col md={4} key={vkey}>
                        <FormGroup>
                          <Label>{vkey.replace(/_/g, ' ').toUpperCase()}</Label>
                          <Input
                            type="text"
                            name={vkey}
                            value={vitamin[vkey]}
                            onChange={e => handleVitaminChange(vidx, e)}
                          />
                        </FormGroup>
                      </Col>
                    ))}
                    <Col md={12}>
                      <Button color="danger" size="sm" onClick={() => handleRemoveVitamin(vidx)}>- Remove Vitamin Block</Button>
                    </Col>
                  </Row>
                ))}
                <Button color="success" size="sm" onClick={handleAddVitamin}>+ Add Vitamin Block</Button>

                {/* Image Upload */}
                <hr />
                <FormGroup>
                  <Label>Recipe Image</Label>
                  <Input type="file" onChange={handleImageChange} />
                  <div className="mt-3">
                    <img
                      src={imagePreview || "/img/theme/chef.png"}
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

                <hr />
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