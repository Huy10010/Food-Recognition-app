import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Card,
  CardBody,
  Container,
  Row,
  Col,
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Spinner,
  Alert
} from "reactstrap";
import HeaderUpdateRecipe from "../components/Headers/HeaderUpdateRecipe";

const apiDomain = process.env.REACT_APP_PUBLIC_DOMAIN;

const defaultIngredient = { name_ingredient: "", quantity: "", unit: "", image: "" };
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

const typeOptions = ["Main Course", "Appetizer", "Beverage", "Dessert"];

const UpdateRecipe = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imageFile, setImageFile] = useState(null);

  const [form, setForm] = useState({
    name_recipe: "",
    summary: "",
    status: "",
    type: "",
    image: "",
    ingredients: [ { ...defaultIngredient } ],
    steps: [ { ...defaultStep } ],
    nutrition: { ...defaultNutrition },
    vitamins: [ { ...defaultVitamin } ]
  });

  // Fetch recipe detail and populate form
  useEffect(() => {
    const fetchRecipe = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${apiDomain}/api/recipe/${id}`);
        if (!response.ok) throw new Error("Failed to fetch recipe");
        const data = await response.json();
        setForm({
          name_recipe: data.name_recipe || "",
          summary: data.summary || "",
          status: data.status || "",
          type: data.type || "",
          image: data.image || "",
          ingredients: data.ingredients && data.ingredients.length > 0 ? data.ingredients : [ { ...defaultIngredient } ],
          steps: data.steps && data.steps.length > 0 ? data.steps : [ { ...defaultStep } ],
          nutrition: data.nutrition || { ...defaultNutrition },
          vitamins: data.vitamins && Object.keys(data.vitamins || {}).length > 0 ? [ { ...data.vitamins } ] : [ { ...defaultVitamin } ]
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchRecipe();
  }, [id]);

  // Handle main fields
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Handle image upload
  const handleImageChange = (e) => {
    setImageFile(e.target.files[0]);
  };

  // Handle ingredients
  const handleIngredientChange = (idx, e) => {
    const newIngredients = [...form.ingredients];
    newIngredients[idx][e.target.name] = e.target.value;
    setForm({ ...form, ingredients: newIngredients });
  };
  const handleAddIngredient = () => {
    setForm({ ...form, ingredients: [ ...form.ingredients, { ...defaultIngredient } ] });
  };
  const handleRemoveIngredient = (idx) => {
    const newIngredients = form.ingredients.filter((_, i) => i !== idx);
    setForm({ ...form, ingredients: newIngredients.length ? newIngredients : [ { ...defaultIngredient } ] });
  };

  // Handle steps
  const handleStepChange = (idx, e) => {
    const newSteps = [...form.steps];
    newSteps[idx][e.target.name] = e.target.value;
    setForm({ ...form, steps: newSteps });
  };
  const handleAddStep = () => {
    setForm({ ...form, steps: [ ...form.steps, { ...defaultStep, step_number: form.steps.length + 1 } ] });
  };
  const handleRemoveStep = (idx) => {
    const newSteps = form.steps.filter((_, i) => i !== idx).map((step, i) => ({ ...step, step_number: i + 1 }));
    setForm({ ...form, steps: newSteps.length ? newSteps : [ { ...defaultStep } ] });
  };

  // Handle nutrition
  const handleNutritionChange = (e) => {
    setForm({ ...form, nutrition: { ...form.nutrition, [e.target.name]: e.target.value } });
  };

  // Handle vitamins
  const handleVitaminChange = (idx, e) => {
    const newVitamins = [...form.vitamins];
    newVitamins[idx][e.target.name] = e.target.value;
    setForm({ ...form, vitamins: newVitamins });
  };

  // Add/Remove vitamin (usually only one block, but keep array for structure)
  const handleAddVitamin = () => {
    setForm({ ...form, vitamins: [ ...form.vitamins, { ...defaultVitamin } ] });
  };
  const handleRemoveVitamin = (idx) => {
    const newVitamins = form.vitamins.filter((_, i) => i !== idx);
    setForm({ ...form, vitamins: newVitamins.length ? newVitamins : [ { ...defaultVitamin } ] });
  };

  // Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    try {
      const accessToken = localStorage.getItem("access_token");
      const formData = new FormData();

      formData.append("recipe_data", JSON.stringify(form));
      if (imageFile) {
        formData.append("image", imageFile);
      }

      const response = await fetch(`${apiDomain}/api/recipe/update/${id}`, {
        method: "PUT",
        headers: {
          ...(accessToken && { "Authorization": `Bearer ${accessToken}` })
        },
        body: formData
      });

      if (!response.ok) {
        const errMsg = await response.text();
        throw new Error(errMsg);
      }
      alert("Recipe updated successfully!");
      navigate("/admin/recipes");
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <Spinner color="primary" className="m-5" />;
  if (error) return <Alert color="danger" className="m-5">{error}</Alert>;

  return (
    <>
      <HeaderUpdateRecipe />
      <Container className="mt--7" fluid>
        <Row>
          <Col md="8" className="mx-auto">
            <Card className="shadow">
              <CardBody>
                <Form onSubmit={handleSubmit} encType="multipart/form-data">
                  {/* Main fields */}
                  <FormGroup>
                    <Label for="name_recipe">Name</Label>
                    <Input
                      type="text"
                      name="name_recipe"
                      id="name_recipe"
                      value={form.name_recipe}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                  <FormGroup>
                    <Label for="summary">Summary</Label>
                    <Input
                      type="textarea"
                      name="summary"
                      id="summary"
                      value={form.summary}
                      onChange={handleChange}
                    />
                  </FormGroup>
                  <FormGroup>
                    <Label for="status">Status</Label>
                    <Input
                      type="select"
                      name="status"
                      id="status"
                      value={form.status}
                      onChange={handleChange}
                    >
                      <option value="">Choose...</option>
                      <option value="Published">Published</option>
                      <option value="Draft">Draft</option>
                    </Input>
                  </FormGroup>
                  <FormGroup>
                    <Label for="type">Type</Label>
                    <Input
                      type="select"
                      name="type"
                      id="type"
                      value={form.type}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Choose type...</option>
                      {typeOptions.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </Input>
                  </FormGroup>
                  <FormGroup>
                    <Label for="image">Image file name</Label>
                    <Input
                      type="text"
                      name="image"
                      id="image"
                      value={form.image}
                      onChange={handleChange}
                      disabled={!!imageFile}
                    />
                    {form.image && (
                      <img
                        src={`${apiDomain}/api/file/get-file/recipes/${form.image}`}
                        alt="Recipe"
                        style={{ width: "100px", marginTop: "10px", borderRadius: "8px" }}
                      />
                    )}
                  </FormGroup>
                  <FormGroup>
                    <Label for="imageUpload">Upload New Image</Label>
                    <Input
                      type="file"
                      id="imageUpload"
                      name="imageUpload"
                      accept="image/*"
                      onChange={handleImageChange}
                    />
                  </FormGroup>

                  {/* Ingredients */}
                  <hr />
                  <h5>Ingredients</h5>
                  {form.ingredients.map((ingredient, idx) => (
                    <Row key={idx} className="mb-2">
                      <Col md={5}>
                        <Input
                          type="text"
                          name="name_ingredient"
                          placeholder="Ingredient name"
                          value={ingredient.name_ingredient}
                          onChange={(e) => handleIngredientChange(idx, e)}
                        />
                      </Col>
                      <Col md={3}>
                        <Input
                          type="text"
                          name="quantity"
                          placeholder="Quantity"
                          value={ingredient.quantity}
                          onChange={(e) => handleIngredientChange(idx, e)}
                        />
                      </Col>
                      <Col md={3}>
                        <Input
                          type="text"
                          name="unit"
                          placeholder="Unit"
                          value={ingredient.unit}
                          onChange={(e) => handleIngredientChange(idx, e)}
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
                  {form.steps.map((step, idx) => (
                    <Row key={idx} className="mb-2">
                      <Col md={2}>
                        <Input
                          type="number"
                          name="step_number"
                          min={1}
                          value={step.step_number}
                          onChange={(e) => handleStepChange(idx, e)}
                          disabled
                        />
                      </Col>
                      <Col md={9}>
                        <Input
                          type="text"
                          name="content"
                          placeholder="Step content"
                          value={step.content}
                          onChange={(e) => handleStepChange(idx, e)}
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
                            value={form.nutrition[nut]}
                            onChange={handleNutritionChange}
                          />
                        </FormGroup>
                      </Col>
                    ))}
                  </Row>

                  {/* Vitamins */}
                  <hr />
                  <h5>Vitamins</h5>
                  {form.vitamins.map((vitamin, vidx) => (
                    <Row key={vidx}>
                      {Object.keys(defaultVitamin).map((vkey, idx) => (
                        <Col md={4} key={vkey}>
                          <FormGroup>
                            <Label>{vkey.replace(/_/g, ' ').toUpperCase()}</Label>
                            <Input
                              type="text"
                              name={vkey}
                              value={vitamin[vkey]}
                              onChange={(e) => handleVitaminChange(vidx, e)}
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

                  <hr />
                  <Button color="primary" type="submit">Update</Button>
                  <Button color="secondary" type="button" className="ms-2" onClick={() => navigate("/admin/recipes")}>Cancel</Button>
                </Form>
              </CardBody>
            </Card>
          </Col>
        </Row>
      </Container>
    </>
  );
};

export default UpdateRecipe;